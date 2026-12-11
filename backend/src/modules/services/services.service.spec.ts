import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ServicesService } from './services.service';
import { RequestStatus } from '../../database/entities/service-request.entity';
import { UserRole } from '../../database/entities/user.entity';
import { AuditAction } from '../../database/entities/audit-log.entity';

type RepoMock = Record<string, jest.Mock>;

function makeRepo(): RepoMock {
  return {
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => ({ id: 'new-id', ...v })),
    update: jest.fn(async () => ({ affected: 1 })),
  };
}

const staff = { id: 'staff-1', role: UserRole.STAFF } as any;
const student = { id: 'student-1', role: UserRole.STUDENT } as any;

describe('ServicesService (document requests)', () => {
  let requestRepo: RepoMock;
  let docTypeRepo: RepoMock;
  let audit: { log: jest.Mock };
  let service: ServicesService;

  beforeEach(() => {
    requestRepo = makeRepo();
    docTypeRepo = makeRepo();
    audit = { log: jest.fn(async () => undefined) };
    service = new ServicesService(
      requestRepo as any,
      docTypeRepo as any,
      audit as any,
    );
  });

  function existingRequest(status: RequestStatus, extra: object = {}) {
    const req = {
      id: 'req-1',
      trackingNumber: 'RSMS-20261211-1234',
      status,
      userId: student.id,
      user: null,
      ...extra,
    };
    requestRepo.findOne.mockResolvedValue(req);
    return req;
  }

  describe('create', () => {
    it('creates a pending request with an RSMS tracking number', async () => {
      docTypeRepo.findOne.mockResolvedValue({ id: 'doc-1', name: 'Diploma' });
      const saved = await service.create(
        { documentTypeId: 'doc-1', copies: 1, purpose: 'Employment' },
        student,
      );
      expect(saved.status).toBe(RequestStatus.PENDING);
      expect(saved.trackingNumber).toMatch(/^RSMS-\d{8}-\d{4}$/);
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.CREATE }),
      );
    });

    it('rejects an unknown or inactive document type', async () => {
      docTypeRepo.findOne.mockResolvedValue(null);
      await expect(
        service.create({ documentTypeId: 'x', copies: 1 }, student),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(requestRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('findByTracking', () => {
    it('returns the request without the requester password data', async () => {
      requestRepo.findOne.mockResolvedValue({
        id: 'req-1',
        trackingNumber: 'RSMS-20261211-1234',
        user: {
          id: 'u',
          firstName: 'A',
          lastName: 'B',
          email: 'e',
          passwordHash: 'secret',
        },
      });
      const result = await service.findByTracking('RSMS-20261211-1234');
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('throws Not Found for an unknown tracking number', async () => {
      requestRepo.findOne.mockResolvedValue(null);
      await expect(
        service.findByTracking('RSMS-00000000-0000'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('updateStatus (allowed transitions)', () => {
    const allowed: [RequestStatus, RequestStatus][] = [
      [RequestStatus.PENDING, RequestStatus.PROCESSING],
      [RequestStatus.PENDING, RequestStatus.FORWARDED_TO_MAIN],
      [RequestStatus.PROCESSING, RequestStatus.READY_FOR_PICKUP],
      [RequestStatus.FORWARDED_TO_MAIN, RequestStatus.READY_FOR_PICKUP],
      [RequestStatus.READY_FOR_PICKUP, RequestStatus.RELEASED],
      [RequestStatus.PROCESSING, RequestStatus.REJECTED],
    ];

    it.each(allowed)('allows %s -> %s', async (from, to) => {
      existingRequest(from);
      await service.updateStatus('req-1', { status: to }, staff);
      expect(requestRepo.update).toHaveBeenCalledWith(
        'req-1',
        expect.objectContaining({ status: to }),
      );
    });

    it('stamps completedAt when a request is released', async () => {
      existingRequest(RequestStatus.READY_FOR_PICKUP);
      await service.updateStatus(
        'req-1',
        { status: RequestStatus.RELEASED },
        staff,
      );
      const data = requestRepo.update.mock.calls[0][1];
      expect(data.completedAt).toBeInstanceOf(Date);
    });

    it('stores the rejection reason', async () => {
      existingRequest(RequestStatus.PENDING);
      await service.updateStatus(
        'req-1',
        { status: RequestStatus.REJECTED, rejectionReason: 'Unpaid fees' },
        staff,
      );
      expect(requestRepo.update.mock.calls[0][1].rejectionReason).toBe(
        'Unpaid fees',
      );
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.REJECT }),
      );
    });
  });

  describe('updateStatus (blocked transitions)', () => {
    const blocked: [RequestStatus, RequestStatus][] = [
      [RequestStatus.PENDING, RequestStatus.RELEASED],
      [RequestStatus.PENDING, RequestStatus.READY_FOR_PICKUP],
      [RequestStatus.READY_FOR_PICKUP, RequestStatus.PROCESSING],
      [RequestStatus.RELEASED, RequestStatus.PROCESSING],
      [RequestStatus.CANCELLED, RequestStatus.PROCESSING],
      [RequestStatus.REJECTED, RequestStatus.PENDING],
    ];

    it.each(blocked)('blocks %s -> %s', async (from, to) => {
      existingRequest(from);
      await expect(
        service.updateStatus('req-1', { status: to }, staff),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(requestRepo.update).not.toHaveBeenCalled();
    });

    it('throws Not Found for an unknown request id', async () => {
      requestRepo.findOne.mockResolvedValue(null);
      await expect(
        service.updateStatus(
          'missing',
          { status: RequestStatus.PROCESSING },
          staff,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('cancel', () => {
    it('lets a student cancel their own pending request', async () => {
      existingRequest(RequestStatus.PENDING);
      await service.cancel('req-1', student);
      expect(requestRepo.update).toHaveBeenCalledWith('req-1', {
        status: RequestStatus.CANCELLED,
      });
    });

    it("forbids a student from cancelling someone else's request", async () => {
      existingRequest(RequestStatus.PENDING, { userId: 'another-student' });
      await expect(service.cancel('req-1', student)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('refuses to cancel a request that is already ready for pickup', async () => {
      existingRequest(RequestStatus.READY_FOR_PICKUP);
      await expect(service.cancel('req-1', student)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });
});
