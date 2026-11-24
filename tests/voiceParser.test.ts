import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseVoiceInvoiceLocal, SAMPLE_TRADE_NOTES } from '../lib/voiceParser.ts';
import { calculateInvoiceTotals } from '../lib/invoiceMath.ts';

const FIXED_NOW = new Date('2026-11-23T12:00:00Z');

describe('parseVoiceInvoiceLocal', () => {
  it('parses plumber transcript with decimal hours, flat parts, trip charge, phone, and net 15', () => {
    const result = parseVoiceInvoiceLocal(
      'Invoice to Dave Miller 555-234-5678, 2.5 hours labor at $95 an hour, water heater valve $145, copper fittings 60 dollars, trip charge $65, net 15.',
      FIXED_NOW
    );

    assert.equal(result.parseSource, 'local-regex');
    assert.equal(result.clientName, 'Dave Miller');
    assert.equal(result.clientPhone, '555-234-5678');
    assert.equal(result.dueDays, 15);
    assert.equal(result.dueDate, '2026-12-08');
    assert.ok(result.confidence >= 0.8);

    assert.equal(result.lineItems.length, 4);
    assert.deepEqual(
      result.lineItems.map((i) => ({
        category: i.category,
        quantity: i.quantity,
        unit_price_cents: i.unit_price_cents,
      })),
      [
        { category: 'labor', quantity: 2.5, unit_price_cents: 9500 },
        { category: 'parts', quantity: 1, unit_price_cents: 14500 },
        { category: 'parts', quantity: 1, unit_price_cents: 6000 },
        { category: 'fee', quantity: 1, unit_price_cents: 6500 },
      ]
    );

    const totals = calculateInvoiceTotals(result.lineItems, 0);
    // 2.5 * 95 + 145 + 60 + 65 = 237.50 + 270 = 507.50
    assert.equal(totals.subtotalCents, 50750);
  });

  it('parses electrician transcript with quantity x unit price, @ rate, and due on receipt', () => {
    const result = parseVoiceInvoiceLocal(
      'Bill Sarah Chen (555) 891-4420, 1 hour diagnostic at $85, 2 breakers at $35 each, 3 hrs @ 110/hr, service call $75, due on receipt.',
      FIXED_NOW
    );

    assert.equal(result.clientName, 'Sarah Chen');
    assert.equal(result.clientPhone, '(555) 891-4420');
    assert.equal(result.dueDays, 0);
    assert.equal(result.dueDate, '2026-11-23');
    assert.equal(result.lineItems.length, 4);

    assert.equal(result.lineItems[0].category, 'labor');
    assert.equal(result.lineItems[0].quantity, 1);
    assert.equal(result.lineItems[0].unit_price_cents, 8500);

    assert.equal(result.lineItems[1].category, 'parts');
    assert.equal(result.lineItems[1].quantity, 2);
    assert.equal(result.lineItems[1].unit_price_cents, 3500);
    assert.match(result.lineItems[1].description, /Breakers/i);

    assert.equal(result.lineItems[2].category, 'labor');
    assert.equal(result.lineItems[2].quantity, 3);
    assert.equal(result.lineItems[2].unit_price_cents, 11000);

    assert.equal(result.lineItems[3].category, 'fee');
    assert.equal(result.lineItems[3].unit_price_cents, 7500);
  });

  it('parses HVAC transcript with client prefix, due in 7 days, and net 30 variants', () => {
    const hvac = parseVoiceInvoiceLocal(
      'Client Tom Rivera +1 555-309-7712, 2 hours labor at $125 an hour, parts $120, due in 7 days',
      FIXED_NOW
    );
    assert.equal(hvac.clientName, 'Tom Rivera');
    assert.equal(hvac.clientPhone, '+1 555-309-7712');
    assert.equal(hvac.dueDays, 7);
    assert.equal(hvac.dueDate, '2026-11-30');
    assert.equal(hvac.lineItems.length, 2);
    assert.equal(hvac.lineItems[1].category, 'parts');
    assert.equal(hvac.lineItems[1].unit_price_cents, 12000);

    const handyman = parseVoiceInvoiceLocal(
      'for Mike Johnson, drywall patch $180, haul away 50, net 30',
      FIXED_NOW
    );
    assert.equal(handyman.clientName, 'Mike Johnson');
    assert.equal(handyman.dueDays, 30);
    assert.equal(handyman.dueDate, '2026-12-23');
    assert.equal(handyman.lineItems.length, 2);
    assert.equal(handyman.lineItems[0].unit_price_cents, 18000);
    assert.equal(handyman.lineItems[1].category, 'fee');
    assert.equal(handyman.lineItems[1].unit_price_cents, 5000);
  });

  it('handles messy truck-cab speech with bare dollar amounts and zero-price fallback', () => {
    const bareAmounts = parseVoiceInvoiceLocal('for alex reed $150 and $45', FIXED_NOW);
    assert.equal(bareAmounts.clientName, 'Alex Reed');
    assert.equal(bareAmounts.lineItems.length, 2);
    assert.equal(bareAmounts.lineItems[0].unit_price_cents, 15000);
    assert.equal(bareAmounts.lineItems[0].description, 'Service / Job Charge');
    assert.equal(bareAmounts.lineItems[1].unit_price_cents, 4500);

    const noAmounts = parseVoiceInvoiceLocal('Fixed kitchen sink P-trap leak for Jane Doe', FIXED_NOW);
    assert.equal(noAmounts.clientName, 'Jane Doe');
    assert.equal(noAmounts.lineItems.length, 1);
    assert.equal(noAmounts.lineItems[0].unit_price_cents, 0);
    assert.match(noAmounts.lineItems[0].description, /Kitchen Sink/i);
    assert.equal(noAmounts.dueDays, 7);

    const empty = parseVoiceInvoiceLocal('   ', FIXED_NOW);
    assert.equal(empty.lineItems.length, 0);
    assert.equal(empty.confidence, 0);
  });

  it('parses all 3 SAMPLE_TRADE_NOTES cleanly with positive totals', () => {
    assert.equal(SAMPLE_TRADE_NOTES.length, 3);
    const trades = new Set(SAMPLE_TRADE_NOTES.map((s) => s.trade));
    assert.deepEqual(trades, new Set(['plumber', 'electrician', 'hvac']));

    for (const sample of SAMPLE_TRADE_NOTES) {
      const parsed = parseVoiceInvoiceLocal(sample.transcript, FIXED_NOW);
      assert.ok(parsed.clientName.length > 0, `${sample.id} missing clientName`);
      assert.ok(parsed.clientPhone.length > 0, `${sample.id} missing clientPhone`);
      assert.ok(parsed.lineItems.length >= 3, `${sample.id} expected >= 3 line items`);
      const totals = calculateInvoiceTotals(parsed.lineItems, 8.25);
      assert.ok(totals.totalCents > 0, `${sample.id} totalCents must be positive`);
      assert.equal(parsed.parseSource, 'local-regex');
    }
  });
});
