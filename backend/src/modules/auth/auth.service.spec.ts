import { UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { User, UserRole } from '../../database/entities/user.entity';

describe('AuthService (staff and admin login)', () => {
  const jwt = new JwtService({ secret: 'unit-test-secret' });
  const config = { get: jest.fn(() => 4) }; // low bcrypt cost keeps the tests fast
  let repo: Record<string, jest.Mock>;
  let service: AuthService;
  let storedUser: Pick<
    User,
    'id' | 'email' | 'firstName' | 'lastName' | 'role' | 'isActive' | 'passwordHash'
  >;

  beforeAll(async () => {
    storedUser = {
      id: 'admin-1',
      email: 'admin@example.test',
      firstName: 'Test',
      lastName: 'Admin',
      role: UserRole.ADMIN,
      isActive: true,
      passwordHash: await bcrypt.hash('Correct-Pass1', 4),
    };
  });

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      update: jest.fn(() => Promise.resolve({ affected: 1 })),
      create: jest.fn((v) => v),
      save: jest.fn((v) => Promise.resolve({ id: 'new-user', ...v })),
    };
    service = new AuthService(repo as never, jwt, config as never);
  });

  it('returns a signed token and the user role for valid credentials', async () => {
    repo.findOne.mockResolvedValue(storedUser);
    const result = await service.login({
      email: storedUser.email,
      password: 'Correct-Pass1',
    });
    const payload = jwt.verify(result.accessToken);
    expect(payload).toMatchObject({ sub: 'admin-1', role: UserRole.ADMIN });
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(repo.update).toHaveBeenCalledWith(
      'admin-1',
      expect.objectContaining({ lastLoginAt: expect.any(Date) }),
    );
  });

  it('rejects a wrong password with a generic message', async () => {
    repo.findOne.mockResolvedValue(storedUser);
    await expect(
      service.login({ email: storedUser.email, password: 'Wrong-Pass1' }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rejects an unknown or deactivated account (only active users are looked up)', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(
      service.login({ email: 'nobody@example.test', password: 'Whatever1' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { email: 'nobody@example.test', isActive: true },
    });
  });

  it('rejects password login for a Google-only account', async () => {
    repo.findOne.mockResolvedValue({ ...storedUser, passwordHash: null });
    await expect(
      service.login({ email: storedUser.email, password: 'Correct-Pass1' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses to register an email that already exists', async () => {
    repo.findOne.mockResolvedValue(storedUser);
    await expect(
      service.register({
        firstName: 'A',
        lastName: 'B',
        email: storedUser.email,
        password: 'Another-Pass1',
      } as never),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('accepts only a 6-digit PIN', async () => {
    await expect(service.setPin('admin-1', '12ab')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.setPin('admin-1', '123456')).resolves.toEqual({
      message: 'PIN set successfully',
    });
  });
});
