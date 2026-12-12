/**
 * HTTP integration tests for the RSMS API.
 *
 * These tests start a real NestJS HTTP application with the same global
 * prefix (/api/v1) and ValidationPipe settings as src/main.ts, the real
 * controllers, the real JWT strategy and the real JwtAuthGuard/RolesGuard.
 * They then call the API with supertest exactly as the React frontends do
 * through axios (JSON body, "Authorization: Bearer <token>" header).
 *
 * Only the database layer is replaced: the feature services are mocked, and
 * AuthService runs for real against an in-memory user repository. This checks
 * the contract between the frontends and the backend (routes, request
 * validation, authentication and role checks, status codes, response shape)
 * without needing a PostgreSQL instance.
 */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';

import { AuthController } from '../src/modules/auth/auth.controller';
import { AuthService } from '../src/modules/auth/auth.service';
import { JwtStrategy } from '../src/modules/auth/jwt.strategy';
import { ServicesController } from '../src/modules/services/services.controller';
import { ServicesService } from '../src/modules/services/services.service';
import { VisitorsController } from '../src/modules/visitors/visitors.controller';
import { VisitorsService } from '../src/modules/visitors/visitors.service';
import { AnnouncementsController } from '../src/modules/announcements/announcements.controller';
import { AnnouncementsService } from '../src/modules/announcements/announcements.service';
import { FaqController } from '../src/modules/faq/faq.controller';
import { FaqService } from '../src/modules/faq/faq.service';
import { UsersController } from '../src/modules/users/users.controller';
import { UsersService } from '../src/modules/users/users.service';
import { User, UserRole } from '../src/database/entities/user.entity';
import { configureTrustProxy } from '../src/common/http/trust-proxy';

const JWT_SECRET = 'integration-test-secret';
const PASSWORD = 'Test-Pass123';
const REQUEST_ID = '0b7f3c1e-5d6a-4e8b-9c0d-1e2f3a4b5c6d';
const DOC_TYPE_ID = '6f1c2b8e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';

const fn = () => jest.fn(async () => ({}));

describe('RSMS API integration (frontend to backend)', () => {
  let app: INestApplication<App>;
  let users: Record<string, any>;
  let adminToken: string;
  let staffToken: string;

  const servicesMock = {
    findAll: jest.fn(async () => ({
      data: [],
      total: 0,
      page: 1,
      limit: 15,
      totalPages: 0,
    })),
    findMyRequests: fn(),
    findByTracking: jest.fn(async (t: string) => ({
      trackingNumber: t,
      status: 'ready_for_pickup',
      documentType: { name: 'Transcript of Records' },
    })),
    findOne: fn(),
    create: fn(),
    updateStatus: jest.fn(async (id: string, dto: any) => ({
      id,
      status: dto.status,
    })),
    cancel: fn(),
  };
  const visitorsMock = {
    getPublicDocumentTypes: jest.fn(async () => [
      { id: DOC_TYPE_ID, name: 'Diploma' },
    ]),
    assessRequestFees: jest.fn(async () => ({
      total: 130,
      lines: [],
      indicative: false,
    })),
    kioskCheckin: jest.fn(async (dto: any) => ({
      queueNumber: 'Q-001',
      trackingNumber:
        dto.purpose === 'document_request' ? 'RSMS-20261211-1234' : null,
    })),
    findAll: fn(),
    getTodayStats: fn(),
    getTodayQueue: jest.fn(async () => ({
      queue: [],
      total: 0,
      waiting: 0,
      skipped: 0,
      served: 0,
    })),
    findOne: fn(),
    markServed: jest.fn(async (id: string) => ({ id, queueStatus: 'served' })),
    skip: fn(),
    recall: fn(),
  };
  const announcementsMock = {
    findAll: fn(),
    findActive: jest.fn(async () => []),
    findOne: fn(),
    create: jest.fn(async (dto: any) => ({ id: 'a-1', ...dto })),
    update: fn(),
    deactivate: fn(),
    remove: jest.fn(async () => ({ message: 'Announcement deleted' })),
  };
  const faqMock = {
    findAll: jest.fn(async () => []),
    findCategories: jest.fn(async () => []),
    findAllAdmin: jest.fn(async () => []),
    getStats: fn(),
    findOne: fn(),
    create: jest.fn(async (dto: any) => ({ id: 'f-1', ...dto })),
    update: fn(),
    remove: jest.fn(async () => ({ message: 'FAQ deleted successfully' })),
  };
  const usersMock = {
    findAll: fn(),
    findOne: fn(),
    create: jest.fn(async (dto: any) => ({
      id: 'u-9',
      ...dto,
      password: undefined,
    })),
    update: fn(),
    changeRole: fn(),
    deactivate: jest.fn(async () => ({
      message: 'User account deactivated successfully',
    })),
    reactivate: fn(),
  };

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    users = {
      'admin-1': {
        id: 'admin-1',
        email: 'admin@example.test',
        firstName: 'Test',
        lastName: 'Admin',
        role: UserRole.ADMIN,
        isActive: true,
        passwordHash,
      },
      'staff-1': {
        id: 'staff-1',
        email: 'staff@example.test',
        firstName: 'Test',
        lastName: 'Staff',
        role: UserRole.STAFF,
        isActive: true,
        passwordHash,
      },
      'inactive-1': {
        id: 'inactive-1',
        email: 'inactive@example.test',
        firstName: 'Old',
        lastName: 'Staff',
        role: UserRole.STAFF,
        isActive: false,
        passwordHash,
      },
    };
    // In-memory stand-in for the users table, honouring the same "where"
    // filters AuthService uses (email/id plus isActive).
    const userRepo = {
      findOne: jest.fn(
        async ({ where }: any) =>
          Object.values(users).find(
            (u: any) =>
              (where.id === undefined || u.id === where.id) &&
              (where.email === undefined || u.email === where.email) &&
              (where.isActive === undefined || u.isActive === where.isActive),
          ) ?? null,
      ),
      update: jest.fn(async () => ({ affected: 1 })),
    };
    const config = {
      get: (key: string) =>
        (
          ({
            'jwt.secret': JWT_SECRET,
            'bcrypt.rounds': 4,
            asksorsuUrl: 'http://localhost:5175',
          }) as any
        )[key],
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 20 }]),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({
          secret: JWT_SECRET,
          signOptions: { expiresIn: '1h' },
        }),
      ],
      controllers: [
        AuthController,
        ServicesController,
        VisitorsController,
        AnnouncementsController,
        FaqController,
        UsersController,
      ],
      providers: [
        AuthService,
        JwtStrategy,
        { provide: ConfigService, useValue: config },
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: ServicesService, useValue: servicesMock },
        { provide: VisitorsService, useValue: visitorsMock },
        { provide: AnnouncementsService, useValue: announcementsMock },
        { provide: FaqService, useValue: faqMock },
        { provide: UsersService, useValue: usersMock },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    // Same settings as src/main.ts
    configureTrustProxy(app);
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api/v1');
    await app.init();

    // Setup logins come from their own client address so they do not use up
    // the login rate limit (5 per minute) of the tests below.
    const login = async (email: string) =>
      (
        await request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .set('X-Forwarded-For', '192.0.2.1')
          .send({ email, password: PASSWORD })
          .expect(200)
      ).body.accessToken as string;
    adminToken = await login('admin@example.test');
    staffToken = await login('staff@example.test');
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  describe('Authentication (Dashboard login page)', () => {
    it('POST /auth/login returns a token and the user role', async () => {
      const res = await http()
        .post('/api/v1/auth/login')
        .send({ email: 'admin@example.test', password: PASSWORD })
        .expect(200);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        role: 'admin',
        email: 'admin@example.test',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('POST /auth/login with a wrong password returns 401', async () => {
      const res = await http()
        .post('/api/v1/auth/login')
        .send({ email: 'admin@example.test', password: 'Wrong-Pass123' })
        .expect(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('POST /auth/login for a deactivated account returns 401', async () => {
      await http()
        .post('/api/v1/auth/login')
        .send({ email: 'inactive@example.test', password: PASSWORD })
        .expect(401);
    });

    it('POST /auth/login with a malformed email returns 400', async () => {
      await http()
        .post('/api/v1/auth/login')
        .send({ email: 'not-an-email', password: PASSWORD })
        .expect(400);
    });

    it('GET /auth/me returns the signed-in user', async () => {
      const res = await http()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);
      expect(res.body.role).toBe('staff');
    });

    it('a protected route without a token returns 401', async () => {
      await http().get('/api/v1/service-requests').expect(401);
    });

    it('a protected route with a tampered token returns 401', async () => {
      await http()
        .get('/api/v1/service-requests')
        .set('Authorization', `Bearer ${staffToken}x`)
        .expect(401);
    });
  });

  describe('Kiosk endpoints (public, no login)', () => {
    it('GET /visitors/document-types lists active document types', async () => {
      const res = await http()
        .get('/api/v1/visitors/document-types')
        .expect(200);
      expect(res.body[0].name).toBe('Diploma');
    });

    it('POST /visitors/checkin for a document request returns a queue number and tracking code', async () => {
      const res = await http()
        .post('/api/v1/visitors/checkin')
        .send({
          visitorName: 'Juan Dela Cruz',
          contactNumber: '09171234567',
          purpose: 'document_request',
          visitorType: 'student',
          documentTypeId: DOC_TYPE_ID,
          copies: 1,
          requestPurpose: 'Employment Application',
          email: 'juan@example.com',
        })
        .expect(201);
      expect(res.body).toEqual({
        queueNumber: 'Q-001',
        trackingNumber: 'RSMS-20261211-1234',
      });
    });

    it('POST /visitors/checkin rejects an invalid purpose with 400', async () => {
      const res = await http()
        .post('/api/v1/visitors/checkin')
        .send({
          visitorName: 'Juan',
          purpose: 'loitering',
          visitorType: 'student',
        })
        .expect(400);
      expect(JSON.stringify(res.body.message)).toContain(
        'purpose must be either',
      );
    });

    it('POST /visitors/checkin rejects more than 10 copies with 400', async () => {
      await http()
        .post('/api/v1/visitors/checkin')
        .send({
          visitorName: 'Juan',
          purpose: 'document_request',
          visitorType: 'student',
          documentTypeId: DOC_TYPE_ID,
          copies: 11,
        })
        .expect(400);
    });

    it('POST /visitors/checkin rejects unknown fields (whitelist) with 400', async () => {
      await http()
        .post('/api/v1/visitors/checkin')
        .send({
          visitorName: 'Juan',
          purpose: 'pick_up',
          visitorType: 'student',
          isAdmin: true,
        })
        .expect(400);
    });
  });

  describe('Portal tracking (public)', () => {
    it('GET /service-requests/track/:code is public and returns the status', async () => {
      const res = await http()
        .get('/api/v1/service-requests/track/RSMS-20261211-1234')
        .expect(200);
      expect(res.body.status).toBe('ready_for_pickup');
    });
  });

  describe('Service requests (Dashboard)', () => {
    it('staff can list requests', async () => {
      await http()
        .get('/api/v1/service-requests?page=1&limit=15')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);
    });

    it('PATCH /service-requests/:id/status passes the new status to the service', async () => {
      const res = await http()
        .patch(`/api/v1/service-requests/${REQUEST_ID}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'processing' })
        .expect(200);
      expect(res.body.status).toBe('processing');
    });

    it('PATCH status with an unknown status value returns 400', async () => {
      await http()
        .patch(`/api/v1/service-requests/${REQUEST_ID}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'done' })
        .expect(400);
    });

    it('PATCH status with a malformed id returns 400', async () => {
      await http()
        .patch('/api/v1/service-requests/not-a-uuid/status')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'processing' })
        .expect(400);
    });
  });

  describe('Counter queue (Dashboard)', () => {
    it('staff can mark a visitor as served', async () => {
      const res = await http()
        .patch(`/api/v1/visitors/${REQUEST_ID}/serve`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({})
        .expect(200);
      expect(res.body.queueStatus).toBe('served');
      expect(visitorsMock.markServed).toHaveBeenCalledWith(
        REQUEST_ID,
        'staff-1',
      );
    });

    it("today's queue requires a login", async () => {
      await http().get('/api/v1/visitors/queue/today').expect(401);
    });
  });

  describe('Announcements', () => {
    it('GET /announcements/active is public (Portal)', async () => {
      await http().get('/api/v1/announcements/active').expect(200);
    });

    it('staff can post an announcement', async () => {
      await http()
        .post('/api/v1/announcements')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          title: 'Enrollment',
          content: 'Enrollment opens on Monday.',
          target: 'all',
        })
        .expect(201);
    });

    it('a content shorter than 10 characters returns 400', async () => {
      await http()
        .post('/api/v1/announcements')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ title: 'Enrollment', content: 'Too short', target: 'all' })
        .expect(400);
    });

    it('staff cannot delete an announcement (admin only)', async () => {
      await http()
        .delete(`/api/v1/announcements/${REQUEST_ID}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(403);
    });

    it('admin can delete an announcement', async () => {
      await http()
        .delete(`/api/v1/announcements/${REQUEST_ID}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });
  });

  describe('FAQs', () => {
    it('GET /faqs is public (Portal assistant)', async () => {
      await http().get('/api/v1/faqs').expect(200);
    });

    it('staff can add an FAQ', async () => {
      await http()
        .post('/api/v1/faqs')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          question: 'How do I get a TOR?',
          answer: 'Request it at the kiosk.',
        })
        .expect(201);
    });

    it('staff cannot delete an FAQ (admin only)', async () => {
      await http()
        .delete(`/api/v1/faqs/${REQUEST_ID}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(403);
    });
  });

  describe('User management (admin only)', () => {
    const newUser = {
      firstName: 'Maria',
      lastName: 'Santos',
      email: 'maria@example.test',
      password: 'Staff-Pass1',
      role: 'staff',
    };

    it('admin can create a user', async () => {
      await http()
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(newUser)
        .expect(201);
    });

    it('a weak password returns 400', async () => {
      await http()
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...newUser, password: 'alllowercase' })
        .expect(400);
    });

    it('staff cannot open user management (403)', async () => {
      await http()
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(403);
    });

    it('admin can deactivate a user', async () => {
      await http()
        .patch(`/api/v1/users/${REQUEST_ID}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });
  });
});
