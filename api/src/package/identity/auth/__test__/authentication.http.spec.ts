import { createHmac } from 'node:crypto';

import { Controller, Get, type INestApplication } from '@nestjs/common';
import { AuthenticationModule, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NotFoundDomainException } from '@/package/shared/lib/exception/not-found-domain.exception.js';
import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';
import { Encrypter } from '@/package/shared/module/cryptography/contracts/encrypter.js';
import { Hasher } from '@/package/shared/module/cryptography/contracts/hasher.js';
import { JwtEncrypter } from '@/package/shared/module/cryptography/jwt-encrypter.js';

import { FakeHasher } from '@test/cryptography/fake-hasher.js';
import { makeOrganization, makeUser } from '@test/factory.js';
import { bootHttp, HTTP_JWT_SECRET } from '@test/http.js';
import { InMemoryOrganizationsRepository } from '@test/repositories/in-memory-organizations-repository.js';
import { InMemoryUsersRepository } from '@test/repositories/in-memory-users-repository.js';
import { IOrganizationsRepository } from '../../organization/contracts/organization-repository.contract.js';
import { IUsersRepository } from '../../user/contracts/user-repository.contract.js';
import { AuthenticateUserUseCase } from '../authenticate-user.use-case.js';
import { AuthenticationController } from '../authentication.controller.js';
import { GetProfileUseCase } from '../get-profile.use-case.js';
import { ResolveSessionUseCase } from '../resolve-session.use-case.js';
import { SwitchOrganizationUseCase } from '../switch-organization.use-case.js';

const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ORGANIZATION_A = '11111111-1111-4111-8111-111111111111';
const ORGANIZATION_B = '22222222-2222-4222-8222-222222222222';
const EMAIL = 'maria@mareos.test';
const PASSWORD = 'secret123';
const MISSING_CREDENTIALS = {
  message: 'Unauthorized',
  statusCode: 401,
  errorCode: 'missing_credentials',
};

// Returns what @CurrentUser() hands a handler.
@Controller('probe')
class ProbeController {
  // Any signed-in User: AuthorizationGuard denies a handler that declares no check.
  @Can.Anyone()
  @Get()
  probe(@CurrentUser() user: UserPayload) {
    return user;
  }
}

const part = (token: string, index: number) =>
  JSON.parse(Buffer.from(token.split('.')[index], 'base64url').toString());

// An HS256 JWT written as @nestjs/jwt (jsonwebtoken) wrote them before this change.
const legacyToken = (payload: object, secret = HTTP_JWT_SECRET) => {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
};

const now = () => Math.floor(Date.now() / 1000);

// The real sign-in and session use cases on in-memory repositories: the User works in A and B.
const bootSignIn = async (env: Record<string, string> = {}) => {
  const users = new InMemoryUsersRepository();
  const organizations = new InMemoryOrganizationsRepository();
  organizations.items.push(
    makeOrganization({ name: 'Atlantic', email: 'a@a.test' }, ORGANIZATION_A),
    makeOrganization({ name: 'Baltic', email: 'b@b.test' }, ORGANIZATION_B),
  );
  users.items.push(
    makeUser({
      id: USER,
      email: EMAIL,
      password: `${PASSWORD}-hashed`,
      activeOrganizationId: ORGANIZATION_A,
      memberships: [
        { organizationId: ORGANIZATION_A, role: 'operator' },
        { organizationId: ORGANIZATION_B, role: 'administrator' },
      ],
    }),
  );

  const { app } = await bootHttp({
    controllers: [AuthenticationController, ProbeController],
    providers: [
      { provide: IUsersRepository, useValue: users },
      { provide: IOrganizationsRepository, useValue: organizations },
      { provide: Hasher, useClass: FakeHasher },
      { provide: Encrypter, useClass: JwtEncrypter },
      AuthenticateUserUseCase,
      GetProfileUseCase,
      ResolveSessionUseCase,
      SwitchOrganizationUseCase,
    ],
    env,
  });

  return app;
};

describe('the token lifetime', () => {
  it('authentication C1 answers 201 with only access_token, an HS256 JWT of sub, jti, iat and exp that lasts JWT_EXPIRATION_IN, without iss or aud', async () => {
    for (const [lifetime, seconds] of [
      ['1d', 86400],
      ['15m', 900],
    ] as const) {
      const app = await bootSignIn({ JWT_EXPIRATION_IN: lifetime });

      try {
        const response = await request(app.getHttpServer())
          .post('/sessions')
          .send({ email: EMAIL, password: PASSWORD });

        expect(response.status, lifetime).toBe(201);
        expect(Object.keys(response.body)).toEqual(['access_token']);

        const token: string = response.body.access_token;
        const [header, payload, signature] = token.split('.');
        expect(part(token, 0).alg).toBe('HS256');
        expect(
          createHmac('sha256', HTTP_JWT_SECRET)
            .update(`${header}.${payload}`)
            .digest('base64url'),
        ).toBe(signature);

        // Exactly these keys: no `iss` and no `aud`.
        const claims = part(token, 1);
        expect(Object.keys(claims).sort()).toEqual([
          'exp',
          'iat',
          'jti',
          'sub',
        ]);
        expect(claims.sub).toBe(USER);
        expect(claims.exp - claims.iat, lifetime).toBe(seconds);
      } finally {
        await app.close();
      }
    }
  });
});

describe('POST /sessions and the bearer guard', () => {
  let app: INestApplication;

  const signIn = () =>
    request(app.getHttpServer())
      .post('/sessions')
      .send({ email: EMAIL, password: PASSWORD });

  beforeEach(async () => {
    app = await bootSignIn();
  });

  afterEach(async () => {
    await app.close();
  });

  it('authentication C2 answers 401 Wrong credentials for an unknown email and for a wrong password', async () => {
    for (const body of [
      { email: 'nobody@mareos.test', password: PASSWORD },
      { email: EMAIL, password: 'other-password' },
    ]) {
      const response = await request(app.getHttpServer())
        .post('/sessions')
        .send(body);

      expect(response.status, body.email).toBe(401);
      expect(response.body.message, body.email).toBe('Wrong credentials');
    }
  });

  it('authentication C3 resolves the session from the token sub on every request, so GET /me follows a switch of Organization', async () => {
    const resolve = vi.spyOn(app.get(ResolveSessionUseCase), 'handle');
    const token: string = (await signIn()).body.access_token;
    const me = () =>
      request(app.getHttpServer())
        .get('/me')
        .set('Authorization', `Bearer ${token}`);

    const before = await me();
    expect(before.status).toBe(200);
    expect(before.body.user.id).toBe(USER);
    expect(before.body.user.organization.id).toBe(ORGANIZATION_A);
    expect(resolve).toHaveBeenLastCalledWith({ userId: USER });

    const switched = await request(app.getHttpServer())
      .post('/organizations/switch')
      .set('Authorization', `Bearer ${token}`)
      .send({ organizationId: ORGANIZATION_B });
    expect(switched.status).toBe(204);

    const after = await me();
    expect(after.status).toBe(200);
    expect(after.body.user.organization.id).toBe(ORGANIZATION_B);
    expect(after.body.user.role).toBe('administrator');
    expect(resolve).toHaveBeenCalledTimes(3);
  });

  it('authentication C3 hands the handler the resolved UserPayload through CurrentUser', async () => {
    const token: string = (await signIn()).body.access_token;

    const response = await request(app.getHttpServer())
      .get('/probe')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      sub: USER,
      name: 'Maria Souza',
      organizationId: ORGANIZATION_A,
      role: 'operator',
      internal: false,
    });
  });

  it('authentication C4 answers 401 missing_credentials with WWW-Authenticate Bearer realm mareos without a bearer token', async () => {
    const bare = await request(app.getHttpServer()).get('/probe');
    const basic = await request(app.getHttpServer())
      .get('/probe')
      .set('Authorization', 'Basic dXNlcjpwYXNz');

    for (const response of [bare, basic]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual(MISSING_CREDENTIALS);
      expect(response.headers['www-authenticate']).toBe(
        'Bearer realm="mareos"',
      );
    }
  });

  it('authentication C5 answers 401 invalid_token for a malformed, an expired and a foreign-signed token', async () => {
    const tokens = {
      malformed: 'abc',
      expired: legacyToken({ sub: USER, iat: now() - 3600, exp: now() - 1 }),
      foreign: legacyToken(
        { sub: USER, iat: now(), exp: now() + 3600 },
        'another-secret-of-thirty-two-byt',
      ),
    };

    for (const [name, token] of Object.entries(tokens)) {
      const response = await request(app.getHttpServer())
        .get('/probe')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status, name).toBe(401);
      expect(response.headers['www-authenticate'], name).toContain(
        'error="invalid_token"',
      );
    }
  });

  it('authentication C7 runs a Public handler without reading the Authorization header', async () => {
    const response = await request(app.getHttpServer())
      .post('/sessions')
      .set('Authorization', 'Bearer garbage')
      .send({ email: EMAIL, password: PASSWORD });

    expect(response.status).toBe(201);
    expect(typeof response.body.access_token).toBe('string');
  });

  it('authentication C14 accepts a token signed by @nestjs/jwt before the deploy until it expires', async () => {
    const issued = now() - 60;
    const live = legacyToken({ sub: USER, iat: issued, exp: now() + 3600 });
    const lapsed = legacyToken({ sub: USER, iat: issued, exp: now() - 1 });

    const accepted = await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${live}`);
    expect(accepted.status).toBe(200);
    expect(accepted.body.user.id).toBe(USER);

    const refused = await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${lapsed}`);
    expect(refused.status).toBe(401);
  });

  it('authentication C22 answers 400 to POST /sessions with an invalid email', async () => {
    const response = await request(app.getHttpServer())
      .post('/sessions')
      .send({ email: 'not-an-email', password: PASSWORD });

    expect(response.status).toBe(400);
  });
});

describe('a token whose session does not resolve', () => {
  it('authentication C6 answers 401 when the session does not resolve or sub is not a UUID', async () => {
    const handle = vi.fn(async (_input: { userId: string }) => {
      throw new NotFoundDomainException('User not found');
    });
    const { app, issue } = await bootHttp({
      controllers: [ProbeController],
      providers: [{ provide: ResolveSessionUseCase, useValue: { handle } }],
    });

    try {
      const gone = await request(app.getHttpServer())
        .get('/probe')
        .set('Authorization', `Bearer ${await issue(USER)}`);
      expect(gone.status).toBe(401);
      expect(gone.headers['www-authenticate']).toContain('realm="mareos"');
      expect(gone.headers['www-authenticate']).toContain(
        'error="invalid_token"',
      );
      expect(handle).toHaveBeenCalledExactlyOnceWith({ userId: USER });

      const notUuid = await request(app.getHttpServer())
        .get('/probe')
        .set('Authorization', `Bearer ${await issue('abc')}`);
      expect(notUuid.status).toBe(401);
      expect(notUuid.headers['www-authenticate']).toContain('realm="mareos"');
      expect(notUuid.headers['www-authenticate']).toContain(
        'error="invalid_token"',
      );
      expect(handle).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });
});

describe('NODE_ENV=production', () => {
  afterEach(() => {
    process.env.NODE_ENV = 'test';
  });

  it('authentication C11 boots with NODE_ENV production and no authentication store, and answers GET /me with 401', async () => {
    const app = await bootSignIn({ NODE_ENV: 'production' });

    try {
      const anonymous = await request(app.getHttpServer()).get('/me');
      expect(anonymous.status).toBe(401);
      expect(anonymous.body).toEqual(MISSING_CREDENTIALS);

      const { access_token } = (
        await request(app.getHttpServer())
          .post('/sessions')
          .send({ email: EMAIL, password: PASSWORD })
      ).body;
      const me = await request(app.getHttpServer())
        .get('/me')
        .set('Authorization', `Bearer ${access_token}`);
      expect(me.status).toBe(200);
    } finally {
      await app.close();
    }

    // The control: in the same environment, refresh tokens left on need a store, and boot fails.
    const refreshing = await Test.createTestingModule({
      imports: [
        AuthenticationModule.forRoot({
          accessToken: { key: HTTP_JWT_SECRET },
        }),
      ],
    }).compile();
    await expect(refreshing.createNestApplication().init()).rejects.toThrow(
      /no store is registered for `refreshTokens`.*NODE_ENV is "production"/,
    );
  });
});
