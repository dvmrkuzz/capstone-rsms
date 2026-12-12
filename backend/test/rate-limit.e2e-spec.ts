/**
 * Rate-limit integration test: repeated failed logins from one client are
 * refused with HTTP 429 once the per-minute limit is reached, which slows down
 * password guessing against the Dashboard login.
 */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';

import { AuthController } from '../src/modules/auth/auth.controller';
import { AuthService } from '../src/modules/auth/auth.service';
import { JwtStrategy } from '../src/modules/auth/jwt.strategy';
import { User } from '../src/database/entities/user.entity';

describe('Login rate limit', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const settings: Record<string, unknown> = {
      'jwt.secret': 'rate-limit-test-secret',
      'bcrypt.rounds': 4,
    };
    const config = { get: (key: string) => settings[key] };
    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 20 }]),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({ secret: 'rate-limit-test-secret' }),
      ],
      controllers: [AuthController],
      providers: [
        AuthService,
        JwtStrategy,
        { provide: ConfigService, useValue: config },
        {
          provide: getRepositoryToken(User),
          useValue: { findOne: jest.fn(async () => null), update: jest.fn() },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('refuses the 11th login attempt within a minute with 429', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@example.test', password: 'Wrong-Pass1' });

    for (let i = 0; i < 10; i++) {
      await attempt().expect(401);
    }
    await attempt().expect(429);
  });
});
