import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ConfigException } from '../config.exception.js';
import { sharedConfigFactory } from '../shared.config.js';

const valid = {
  NODE_ENV: 'test',
  PORT: '3333',
  JWT_SECRET: 'config-spec-secret-of-32-bytes-ok',
  JWT_EXPIRATION_IN: '1d',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  WEB_ORIGIN: 'http://localhost:4200',
  MAIL_HOST: 'localhost',
  MAIL_PORT: '1025',
  MAIL_FROM: 'no-reply@mareos.local',
};

const original = { ...process.env };

const load = (override: Record<string, string | undefined> = {}) => {
  for (const key of Object.keys(valid)) delete process.env[key];
  delete process.env.MAIL_USER;
  delete process.env.MAIL_PASS;
  for (const [key, value] of Object.entries({ ...valid, ...override })) {
    if (value !== undefined) process.env[key] = value;
  }

  return sharedConfigFactory();
};

describe('sharedConfigFactory', () => {
  beforeEach(() => undefined);

  afterEach(() => {
    process.env = { ...original };
  });

  it('[C63] accepts redis and rediss URLs, the web origin and the mail settings', () => {
    const config = load();

    expect(config.redis.url).toBe('redis://localhost:6379');
    expect(config.web.origin).toBe('http://localhost:4200');
    expect(config.mail).toEqual({
      host: 'localhost',
      port: 1025,
      from: 'no-reply@mareos.local',
      user: undefined,
      pass: undefined,
    });
    expect(load({ REDIS_URL: 'rediss://r.example:6380' }).redis.url).toBe(
      'rediss://r.example:6380',
    );
    expect(load({ MAIL_USER: 'u', MAIL_PASS: 'p' }).mail).toMatchObject({
      user: 'u',
      pass: 'p',
    });
  });

  it.each(['REDIS_URL', 'WEB_ORIGIN', 'MAIL_HOST', 'MAIL_PORT', 'MAIL_FROM'])(
    '[C63] throws ConfigException when %s is missing',
    (name) => {
      expect(() => load({ [name]: undefined })).toThrow(ConfigException);
    },
  );

  it('authentication C12 refuses a JWT_SECRET under 32 bytes in UTF-8 naming jwt.secret', () => {
    const short = 'a'.repeat(31);
    expect(Buffer.byteLength(short)).toBe(31);
    expect(() => load({ JWT_SECRET: short })).toThrow(ConfigException);
    expect(() => load({ JWT_SECRET: short })).toThrow(/jwt\.secret/);

    // 16 characters, 32 bytes: the bound is bytes, not characters.
    const accented = 'é'.repeat(16);
    expect(Buffer.byteLength(accented)).toBe(32);
    expect(load({ JWT_SECRET: accented }).jwt.secret).toBe(accented);

    // The length of `openssl rand -base64 48`.
    const generated = 'A'.repeat(64);
    expect(load({ JWT_SECRET: generated }).jwt.secret).toBe(generated);
  });

  it('authentication C13 refuses a JWT_EXPIRATION_IN the module cannot read naming jwt.expirationIn', () => {
    expect(load({ JWT_EXPIRATION_IN: '1d' }).jwt.expirationIn).toBe('1d');
    expect(load({ JWT_EXPIRATION_IN: '15m' }).jwt.expirationIn).toBe('15m');

    for (const value of ['86400', '1 day', '15min']) {
      expect(() => load({ JWT_EXPIRATION_IN: value }), value).toThrow(
        ConfigException,
      );
      expect(() => load({ JWT_EXPIRATION_IN: value }), value).toThrow(
        /jwt\.expirationIn/,
      );
    }
  });

  it('authentication C23 refuses a JWT_EXPIRATION_IN under one second or over 100 years naming jwt.expirationIn', () => {
    for (const value of ['1s', '1000ms', '36525d']) {
      expect(load({ JWT_EXPIRATION_IN: value }).jwt.expirationIn).toBe(value);
    }

    // `999ms` is a token whose exp equals its iat; `5300w` and `36526d` pass 100 years.
    for (const value of ['0s', '999ms', '5300w', '36526d']) {
      expect(() => load({ JWT_EXPIRATION_IN: value }), value).toThrow(
        ConfigException,
      );
      expect(() => load({ JWT_EXPIRATION_IN: value }), value).toThrow(
        /jwt\.expirationIn/,
      );
    }
  });

  it('[C63] throws ConfigException for a REDIS_URL that is not redis:// or rediss:// and a MAIL_PORT that is not a number', () => {
    expect(() => load({ REDIS_URL: 'http://x' })).toThrow(ConfigException);
    expect(() => load({ MAIL_PORT: 'abc' })).toThrow(ConfigException);
  });
});
