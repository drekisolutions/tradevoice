import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const ROOT = resolve(import.meta.dirname, '..');

function read(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), 'utf8');
}

/** Drop API field names that are not rendered copy, plus comments. */
function publicCopy(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/foundingRewardUnlocked/g, '')
    .replace(/showRoofbidWhisper/g, '')
    .replace(/interestedInRoofbid/g, '')
    .replace(/roofbid_ai/g, '');
}

const LANDING_SURFACES = [
  'components/landing/HeroTicketDemo.tsx',
  'components/landing/BetaSignupCard.tsx',
  'components/landing/DrekiForgeFooter.tsx',
  'components/landing/FieldFeedbackConsole.tsx',
  'components/landing/WorkVoiceLandingPage.tsx',
  'components/landing/TrenchRealitySection.tsx',
  'components/landing/IosInstallModal.tsx',
  'components/landing/HexBackground.tsx',
  'app/+html.tsx',
  'app/privacy.tsx',
  'app/terms.tsx',
  'app/(tabs)/index.tsx',
  'public/manifest.json',
];

const FORBIDDEN_CLAIMS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'founding', pattern: /founding/i },
  { label: 'spot counter', pattern: /\d+\s*spots|spots\s+(open|claimed|remaining)/i },
  { label: '$0 today', pattern: /\$0\s+today/i },
  { label: 'free unlimited pro', pattern: /free\s+unlimited|unlimited\s+pro/i },
  { label: 'free year', pattern: /free\s+year|full\s+year|founding\s+year/i },
  { label: '50% off', pattern: /50%\s*off|50%\s+lifetime|lifetime\s+rate/i },
  { label: 'no credit card', pattern: /no\s+credit\s+card/i },
  { label: 'RoofBid pitch', pattern: /roofbid/i },
];

describe('public landing copy', () => {
  const combined = LANDING_SURFACES.map((file) => publicCopy(read(file))).join('\n');

  for (const claim of FORBIDDEN_CLAIMS) {
    it(`does not ship a ${claim.label} claim`, () => {
      assert.doesNotMatch(combined, claim.pattern);
    });
  }

  it('uses the neutral hero and signup lines', () => {
    const hero = read('components/landing/HeroTicketDemo.tsx');
    const nav = read('components/landing/WorkVoiceLandingPage.tsx');
    const signup = read('components/landing/BetaSignupCard.tsx');
    const feedback = read('components/landing/FieldFeedbackConsole.tsx');
    const cab = read('app/(tabs)/index.tsx');

    assert.match(nav, /Start here/);
    assert.match(hero, /Join the tester list/);
    assert.match(hero, /Android and iPhone/);
    assert.match(hero, /GET EARLY ACCESS/);
    assert.match(hero, /accessibilityLabel="Get early access"/);
    assert.doesNotMatch(hero, /No Credit Card/);

    assert.match(signup, /HOW IT WORKS/);
    assert.match(signup, /Get early access\./);
    assert.match(signup, /Join the tester\s+list for install steps and updates/);
    assert.match(signup, /1\. Dictate the job/);
    assert.match(signup, /Get install steps and updates/);
    assert.match(signup, /Enter your first name\./);
    assert.match(signup, /Enter a valid email address\./);
    assert.match(signup, /SEND ME THE INSTALL STEPS/);
    assert.match(signup, /accessibilityLabel="Send me the install steps"/);
    assert.match(signup, /YOU&apos;RE IN/);
    assert.match(signup, /We&apos;ll send install steps\./);
    assert.match(signup, /An account does\s+not give you a paid plan\./);
    assert.match(signup, /Your email \(\{activeTester\?\.email\}\) is saved\./);
    assert.doesNotMatch(signup, /registeredCrewCount\} \/ \{summary\.foundingCap/);

    assert.match(feedback, /Shape WorkVoice/);
    assert.doesNotMatch(feedback, /Unlock Your Founding Year/);
    assert.match(feedback, /\{reportsLogged\} REPORTS LOGGED/);
    assert.match(feedback, />EMAIL \*</);
    assert.match(feedback, /placeholder="Your email"/);
    assert.match(feedback, /Report logged\. Thank you\./);
    assert.match(
      feedback,
      /Enter the email you used on this page so we can file your report\./
    );
    assert.match(feedback, /Join the tester list/);

    assert.match(cab, /Back to the WorkVoice site/);
    assert.match(cab, /accessibilityLabel="Back to the WorkVoice site"/);
  });

  it('keeps the existing signup and feedback payloads', () => {
    const signup = read('components/landing/BetaSignupCard.tsx');
    const feedback = read('components/landing/FieldFeedbackConsole.tsx');

    assert.match(signup, /submitBetaSignup\(\{/);
    assert.match(signup, /firstName:\s*cleanFirst/);
    assert.match(signup, /shopName:\s*shopName\.trim\(\)/);
    assert.match(signup, /email:\s*cleanEmail/);
    assert.match(signup, /storeEmail:\s*cleanEmail/);
    assert.match(signup, /testerOptIn:\s*true/);
    assert.match(signup, /phone:\s*phone\.trim\(\)/);
    assert.match(signup, /primaryTrade/);
    assert.match(signup, /rigCount/);
    assert.match(signup, /devicePlatform:\s*platform/);
    assert.doesNotMatch(signup, /submitRoofbidInterest/);

    assert.match(feedback, /submitFieldFeedback\(\{/);
    assert.match(feedback, /feedbackType:\s*activeTab/);
    assert.match(feedback, /email:\s*cleanEmail/);
  });
});

describe('iPhone tester page fixes (Dec 4, 2026)', () => {
  it('shows consent, links Terms and Privacy at the signup button, and drops SMS wording', () => {
    const signup = read('components/landing/BetaSignupCard.tsx');
    assert.match(signup, /By tapping Send me the install steps, you agree to the/);
    assert.match(signup, /router\.push\('\/terms'\)/);
    assert.match(signup, /router\.push\('\/privacy'\)/);
    assert.match(signup, /We do not send marketing texts\./);
    assert.doesNotMatch(signup, /SMS updates/i);
  });

  it('shows the business postal address in the footer', () => {
    const footer = read('components/landing/DrekiForgeFooter.tsx');
    assert.match(footer, /13174 Hill Hwy, Manitou Beach, MI 49253/);
  });

  it('ships no hardcoded subscription prices in app screens', () => {
    for (const file of ['app/upgrade.tsx', 'app/onboarding.tsx', 'app/terms.tsx', 'app/(tabs)/settings.tsx']) {
      assert.doesNotMatch(read(file), /\$\d+(\.\d{2})?\s*(\/|per)?\s*(yr|year|mo|month)|\$129|\$14\.99|\$10\.75/i, file);
    }
  });

  it('hides plan cards and the Google Play purchase disclosure off Android', () => {
    const upgrade = read('app/upgrade.tsx');
    assert.match(upgrade, /const storeBillingAvailable = Platform\.OS === 'android';/);
    assert.match(upgrade, /\{storeBillingAvailable \? \(\s*<>\s*<View style=\{styles\.plansStack\}>/);
  });
});
