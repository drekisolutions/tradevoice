import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildSmsUri } from '../lib/invoiceMath.ts';
import {
  detectIosWebEnvironment,
  detectSmsPlatform,
  IOS_INSTALL_CANONICAL_URL,
  IOS_INSTALL_QR_URL,
  isIosUserAgent,
  isStandalonePwa,
  readCabQueryParam,
  shouldAutoOpenIosInstall,
} from '../lib/iosPwa.ts';

describe('iPhone install link', () => {
  it('copies the WorkVoice domain with ?install=ios so Safari opens the install sheet', () => {
    assert.equal(
      IOS_INSTALL_CANONICAL_URL,
      'https://workvoice.dreki-solutions.ai/?install=ios'
    );
    assert.equal(IOS_INSTALL_QR_URL, IOS_INSTALL_CANONICAL_URL);
    assert.equal(shouldAutoOpenIosInstall('?install=ios'), true);
    assert.doesNotMatch(IOS_INSTALL_CANONICAL_URL, /vercel\.app/);
  });
});

describe('isStandalonePwa detection', () => {
  it('returns true when navigator.standalone is true (iOS Home Screen app)', () => {
    assert.equal(
      isStandalonePwa({
        navigator: { standalone: true },
        location: { search: '' },
      }),
      true
    );
  });

  it('returns true when display-mode: standalone media query matches', () => {
    assert.equal(
      isStandalonePwa({
        navigator: { standalone: false },
        matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
        location: { search: '' },
      }),
      true
    );
  });

  it('returns true when ?standalone=1 query parameter is present', () => {
    assert.equal(
      isStandalonePwa({
        navigator: { standalone: false },
        matchMedia: () => ({ matches: false }),
        location: { search: '?standalone=1' },
      }),
      true
    );
  });

  it('returns false in normal browser contexts including ?cab=1 or ?install=ios', () => {
    assert.equal(
      isStandalonePwa({
        navigator: { standalone: false },
        matchMedia: () => ({ matches: false }),
        location: { search: '?cab=1' },
      }),
      false
    );
    assert.equal(
      isStandalonePwa({
        location: { search: '?install=ios' },
      }),
      false
    );
    assert.equal(isStandalonePwa(undefined), false);
  });
});

describe('query param helpers', () => {
  it('detects ?install=ios and ?cab=1 accurately', () => {
    assert.equal(shouldAutoOpenIosInstall('?install=ios'), true);
    assert.equal(shouldAutoOpenIosInstall('?utm_source=qr&install=ios'), true);
    assert.equal(shouldAutoOpenIosInstall('?cab=1'), false);
    assert.equal(shouldAutoOpenIosInstall(''), false);

    assert.equal(readCabQueryParam('?cab=1'), true);
    assert.equal(readCabQueryParam('?standalone=1'), false);
  });
});

describe('iOS User-Agent & SMS platform detection', () => {
  const IPHONE_SAFARI_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const IPHONE_CHROME_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
  const IPHONE_FIREFOX_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/132.0 Mobile/15E148 Safari/605.1.15';
  const IPHONE_GSA_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/340.0 Mobile/15E148 Safari/604.1';
  const IPHONE_INSTAGRAM_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 355.0.0';
  const IPHONE_FACEBOOK_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/FBIOS;FBAV/489.0]';
  const IPADOS_DESKTOP_UA =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
  const ANDROID_CHROME_UA =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
  const WINDOWS_DESKTOP_UA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

  it('classifies iOS Safari vs iOS non-Safari vs Desktop properly', () => {
    assert.equal(detectIosWebEnvironment(IPHONE_SAFARI_UA, 5), 'ios_safari');
    assert.equal(detectIosWebEnvironment(IPADOS_DESKTOP_UA, 5), 'ios_safari');

    assert.equal(detectIosWebEnvironment(IPHONE_CHROME_UA, 5), 'ios_non_safari');
    assert.equal(detectIosWebEnvironment(IPHONE_FIREFOX_UA, 5), 'ios_non_safari');
    assert.equal(detectIosWebEnvironment(IPHONE_GSA_UA, 5), 'ios_non_safari');
    assert.equal(detectIosWebEnvironment(IPHONE_INSTAGRAM_UA, 5), 'ios_non_safari');
    assert.equal(detectIosWebEnvironment(IPHONE_FACEBOOK_UA, 5), 'ios_non_safari');

    assert.equal(detectIosWebEnvironment(IPADOS_DESKTOP_UA, 0), 'desktop');
    assert.equal(detectIosWebEnvironment(ANDROID_CHROME_UA, 5), 'desktop');
    assert.equal(detectIosWebEnvironment(WINDOWS_DESKTOP_UA, 0), 'desktop');
  });

  it('routes web iPhone/iPadOS SMS to ios (&body=) and Android/Desktop to android (?body=)', () => {
    assert.equal(isIosUserAgent(IPHONE_SAFARI_UA, 5), true);
    assert.equal(isIosUserAgent(IPADOS_DESKTOP_UA, 5), true);
    assert.equal(isIosUserAgent(ANDROID_CHROME_UA, 5), false);

    assert.equal(detectSmsPlatform('ios'), 'ios');
    assert.equal(detectSmsPlatform('android'), 'android');
    assert.equal(detectSmsPlatform('web', IPHONE_SAFARI_UA, 5), 'ios');
    assert.equal(detectSmsPlatform('web', IPHONE_CHROME_UA, 5), 'ios');
    assert.equal(detectSmsPlatform('web', IPADOS_DESKTOP_UA, 5), 'ios');
    assert.equal(detectSmsPlatform('web', ANDROID_CHROME_UA, 5), 'android');
    assert.equal(detectSmsPlatform('web', WINDOWS_DESKTOP_UA, 0), 'android');

    const iosSms = buildSmsUri(
      '555-234-5678',
      'Hi Sam, invoice ready.',
      detectSmsPlatform('web', IPHONE_SAFARI_UA, 5)
    );
    assert.equal(
      iosSms,
      'sms:5552345678&body=Hi%20Sam%2C%20invoice%20ready.'
    );

    const androidSms = buildSmsUri(
      '555-234-5678',
      'Hi Sam, invoice ready.',
      detectSmsPlatform('web', ANDROID_CHROME_UA, 5)
    );
    assert.equal(
      androidSms,
      'sms:5552345678?body=Hi%20Sam%2C%20invoice%20ready.'
    );
  });
});
