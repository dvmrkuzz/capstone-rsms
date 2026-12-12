import { ConflictException, ForbiddenException } from '@nestjs/common';
import { UsersService } from './users.service';
import { UserRole } from '../../database/entities/user.entity';

describe('UsersService (user account management)', () => {
  const config = { get: jest.fn(() => 4) };
  let repo: Record<string, jest.Mock>;
  let service: UsersService;
  const admin = { id: 'admin-1', role: UserRole.ADMIN } as never;

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn((v) => Promise.resolve({ id: 'user-2', isActive: true, ...v })),
      update: jest.fn(() => Promise.resolve({ affected: 1 })),
    };
    service = new UsersService(repo as never, config as never);
  });

  it('creates a staff account with a hashed password that is never returned', async () => {
    repo.findOne.mockResolvedValue(null);
    const result = await service.create({
      firstName: 'Maria',
      lastName: 'Santos',
      email: 'maria@example.test',
      password: 'Staff-Pass1',
      role: UserRole.STAFF,
    });
    const saved = repo.save.mock.calls[0][0];
    expect(saved.passwordHash).toBeDefined();
    expect(saved.passwordHash).not.toBe('Staff-Pass1');
    expect(result).not.toHaveProperty('passwordHash');
    expect(result.role).toBe(UserRole.STAFF);
  });

  it('refuses a duplicate email', async () => {
    repo.findOne.mockResolvedValue({ id: 'x' });
    await expect(
      service.create({
        firstName: 'Maria',
        lastName: 'Santos',
        email: 'maria@example.test',
        password: 'Staff-Pass1',
        role: UserRole.STAFF,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('deactivates another account (soft delete)', async () => {
    repo.findOne.mockResolvedValue({ id: 'user-2' });
    await service.deactivate('user-2', admin);
    expect(repo.update).toHaveBeenCalledWith('user-2', { isActive: false });
  });

  it('does not let an admin deactivate their own account', async () => {
    repo.findOne.mockResolvedValue({ id: 'admin-1' });
    await expect(service.deactivate('admin-1', admin)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('reactivates an account', async () => {
    repo.findOne.mockResolvedValue({ id: 'user-2' });
    await service.reactivate('user-2');
    expect(repo.update).toHaveBeenCalledWith('user-2', { isActive: true });
  });
});
