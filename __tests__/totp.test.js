jest.mock('react-native-quick-crypto', () => {
  const crypto = require('crypto');
  return {createHash: crypto.createHash.bind(crypto)};
});
jest.mock('react-native-base64', () => {
  const {Buffer} = require('buffer');
  return {encode: value => Buffer.from(value, 'binary').toString('base64')};
});

import {Alert} from 'react-native';
import Totp from '../src/utils/totp';

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Totp', () => {
  describe('getOptions', () => {
    it('keeps backward compatibility with entries without TOTP options', () => {
      expect(Totp.getOptions({name: 'Ancien compte'})).toEqual({
        digits: 6,
        algorithm: 'SHA-1',
        period: 30,
      });
    });

    it('normalizes supported algorithms and numeric options', () => {
      expect(
        Totp.getOptions({algorithm: ' sha256 ', digits: '8', period: '60'}),
      ).toEqual({digits: 8, algorithm: 'SHA-256', period: 60});
    });

    it('falls back to defaults for unsupported or invalid options', () => {
      expect(
        Totp.getOptions({algorithm: 'MD5', digits: '0', period: 'invalid'}),
      ).toEqual({digits: 6, algorithm: 'SHA-1', period: 30});
    });
  });

  it('builds entries with normalized options', () => {
    expect(
      Totp.buildEntry({
        name: 'Université : utilisateur',
        issuer: 'Université',
        algorithm: 'SHA256',
        digits: '8',
        period: '45',
      }),
    ).toEqual({
      name: 'Université : utilisateur',
      issuer: 'Université',
      algorithm: 'SHA-256',
      digits: 8,
      period: 45,
    });
  });

  it('parses the TOTP parameters from an otpauth URI', () => {
    expect(
      Totp.parseTotpUrl(
        'otpauth://totp/Example%3Aalice%40example.org?secret=JBSWY3DPEHPK3PXP&issuer=Example&algorithm=SHA256&digits=8&period=45',
      ),
    ).toEqual({
      secret: 'JBSWY3DPEHPK3PXP',
      name: 'Example:alice@example.org',
      issuer: 'Example',
      algorithm: 'SHA-256',
      digits: 8,
      period: 45,
    });
  });

  it('uses standard defaults when optional URI parameters are absent', () => {
    expect(
      Totp.parseTotpUrl(
        'otpauth://totp/Example%3Aalice?secret=JBSWY3DPEHPK3PXP',
      ),
    ).toEqual({
      secret: 'JBSWY3DPEHPK3PXP',
      name: 'Example:alice',
      issuer: '',
      algorithm: 'SHA-1',
      digits: 6,
      period: 30,
    });
  });

  it.each([
    'https://example.org/not-a-totp-link',
    'otpauth://totp/Example%3Aalice?issuer=Example',
  ])('rejects invalid or incomplete TOTP URI: %s', url => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(Totp.parseTotpUrl(url)).toBeNull();
    expect(alertSpy).toHaveBeenCalledWith(
      'Erreur',
      'QR code invalide pour TOTP.',
    );
  });

  it.each([
    [
      'SHA-1',
      'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
      '94287082',
    ],
    [
      'SHA-256',
      'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA',
      '46119246',
    ],
    [
      'SHA-512',
      'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA',
      '90693936',
    ],
  ])('generates the RFC 6238 %s test vector', (algorithm, secret, expected) => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(59_000));

    expect(Totp.token(secret, {algorithm, digits: 8, period: 30})).toBe(
      expected,
    );
  });

  it('honors a configured period and normalizes spaces and lowercase in the secret', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(59_000));

    expect(
      Totp.token(' gezdgnbvgy3tqojq gezdgnbvgy3tqojq ', {
        algorithm: 'SHA-1',
        digits: 8,
        period: 60,
      }),
    ).toBe('84755224');
  });

  it('validates a matching code and rejects a different code', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(59_000));
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    const options = {algorithm: 'SHA-1', digits: 8, period: 30};

    expect(Totp.isValid('94287082', secret, options)).toBe(true);
    expect(Totp.isValid('00000000', secret, options)).toBe(false);
  });

  it('returns a safe failure result for an invalid secret', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(Totp.token('not-base32')).toBeNull();
    expect(Totp.isValid('123456', 'not-base32')).toBe(false);
  });

  describe('hashTotpSecret', () => {
    it('creates a stable Base64URL hash for the secret and user id', () => {
      expect(Totp.hashTotpSecret('JBSWY3DPEHPK3PXP', 'user-123')).toBe(
        '6FsHzpdcIC_czD1sNSEJcATQZUkvEuXlEkxWLGwhHlw',
      );
    });

    it('uses only the first 20 characters of the secret', () => {
      expect(
        Totp.hashTotpSecret('12345678901234567890EXTRA', 'user-123'),
      ).toBe('jGICUtl33YBw_VW3l8OvasjDikKeQpfr_F9wADGeWws');
    });

    it('returns null when the secret or user id is missing', () => {
      expect(Totp.hashTotpSecret('', 'user-123')).toBeNull();
      expect(Totp.hashTotpSecret('JBSWY3DPEHPK3PXP', '')).toBeNull();
    });
  });

  describe('hasMatchingTotp', () => {
    it('finds a local secret matching the server hash', () => {
      const secrets = {JBSWY3DPEHPK3PXP: {name: 'Example'}};
      const serverHash = Totp.hashTotpSecret('JBSWY3DPEHPK3PXP', 'user-123');

      expect(Totp.hasMatchingTotp(secrets, 'user-123', serverHash)).toBe(true);
    });

    it('returns false when the hash is absent or no secret matches', () => {
      const secrets = {JBSWY3DPEHPK3PXP: {name: 'Example'}};

      expect(Totp.hasMatchingTotp(secrets, 'user-123', null)).toBe(false);
      expect(Totp.hasMatchingTotp(secrets, 'user-123', 'unknown-hash')).toBe(
        false,
      );
    });
  });

  describe('formatCode', () => {
    it('groups a six-digit TOTP code into two readable blocks', () => {
      expect(Totp.formatCode('123456')).toBe('123 456');
    });

    it('shows the fallback when no code is available', () => {
      expect(Totp.formatCode(null)).toBe('N/A');
      expect(Totp.formatCode('')).toBe('N/A');
    });
  });
});
