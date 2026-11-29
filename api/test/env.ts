// 32 bytes, the least @nestjs/authentication accepts for HS256.
export const TEST_JWT_SECRET = 'http-spec-secret-of-32-bytes-min';

// Every variable the configuration validates, with the mail settings of the local Mailpit. The
// harnesses that boot a module spread it into process.env and override what their specs need.
export const TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '3333',
  JWT_SECRET: TEST_JWT_SECRET,
  JWT_EXPIRATION_IN: '1h',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
  REDIS_URL: 'redis://localhost:6379',
  WEB_ORIGIN: 'http://localhost:4200',
  MAIL_HOST: 'localhost',
  MAIL_PORT: '1025',
  MAIL_FROM: 'no-reply@mareos.local',
};
