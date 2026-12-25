/**
 * Phone matching used by the command palette and the duplicate check.
 *
 * The helpers live in @betflow/shared so the web app can reuse them, but
 * packages/shared has no test runner of its own — jest is configured only in
 * apps/api — so they are covered from here.
 */
import {
  classifyLeadOrigin,
  looksLikePhone,
  normalizePhone,
  phoneSearchDigits,
} from '@betflow/shared';

describe('looksLikePhone', () => {
  it.each([
    '0911223344',
    '+251911223344',
    '251 911 223 344',
    '0911-22-33-44',
    '(091) 122 3344',
    '911',
  ])('treats %s as a phone query', (query) => {
    expect(looksLikePhone(query)).toBe(true);
  });

  it.each(['Abebe', 'Saron Taddesse', 'አበበ', 'B-402', '', '  ', '09'])(
    'does not treat "%s" as a phone query',
    (query) => {
      expect(looksLikePhone(query)).toBe(false);
    },
  );
});

describe('phoneSearchDigits', () => {
  it('reduces every Ethiopian format to the same subscriber digits', () => {
    const expected = '911223344';
    expect(phoneSearchDigits('0911223344')).toBe(expected);
    expect(phoneSearchDigits('+251911223344')).toBe(expected);
    expect(phoneSearchDigits('251911223344')).toBe(expected);
    expect(phoneSearchDigits('00251911223344')).toBe(expected);
    expect(phoneSearchDigits('911223344')).toBe(expected);
    expect(phoneSearchDigits('+251 911 22 33 44')).toBe(expected);
  });

  it('handles 07 mobile numbers the same way', () => {
    expect(phoneSearchDigits('0711223344')).toBe('711223344');
    expect(phoneSearchDigits('+251711223344')).toBe('711223344');
  });

  it('supports partial input so the palette can match as you type', () => {
    expect(phoneSearchDigits('0911')).toBe('911');
    expect(phoneSearchDigits('+2519112')).toBe('9112');
  });

  it('keeps international diaspora numbers intact', () => {
    expect(phoneSearchDigits('+14045550199')).toBe('14045550199');
    expect(phoneSearchDigits('+971551234567')).toBe('971551234567');
  });

  it('returns null when nothing useful is left', () => {
    expect(phoneSearchDigits('')).toBeNull();
    expect(phoneSearchDigits(null)).toBeNull();
    expect(phoneSearchDigits('Abebe')).toBeNull();
    expect(phoneSearchDigits('09')).toBeNull();
    expect(phoneSearchDigits('00251')).toBeNull();
  });

  it('matches the digits inside what normalizePhone stores', () => {
    // The fragment must be a substring of the stored value, or the palette
    // would never find a record it had itself normalized on create.
    const stored = normalizePhone('0911223344');
    const fragment = phoneSearchDigits('0911223344');
    expect(stored).toBe('+251911223344');
    expect(stored!.includes(fragment!)).toBe(true);
  });

  it('matches a stored 07 number from any typed format', () => {
    const stored = normalizePhone('0711223344')!;
    for (const typed of ['0711223344', '+251711223344', '711223344', '0711']) {
      expect(stored.includes(phoneSearchDigits(typed)!)).toBe(true);
    }
  });
});

describe('classifyLeadOrigin', () => {
  it('treats a local number as not diaspora', () => {
    expect(classifyLeadOrigin('0911223344').isDiaspora).toBe(false);
  });

  it('flags a foreign country code as diaspora', () => {
    const info = classifyLeadOrigin('+14045550199');
    expect(info.isDiaspora).toBe(true);
    expect(info.countryCode).toBe('+1');
  });
});
