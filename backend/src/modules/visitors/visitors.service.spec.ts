import { BadRequestException, NotFoundException } from '@nestjs/common';
import { VisitorsService } from './visitors.service';
import {
  QueueStatus,
  VisitorPurpose,
  VisitorType,
} from '../../database/entities/visitor-log.entity';
import { RequestStatus } from '../../database/entities/service-request.entity';

function makeRepo() {
  return {
    count: jest.fn(() => Promise.resolve(0)),
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn((v) => Promise.resolve(v)),
    update: jest.fn(() => Promise.resolve({ affected: 1 })),
  };
}

describe('VisitorsService (kiosk check-in and counter queue)', () => {
  let visitorRepo: ReturnType<typeof makeRepo>;
  let requestRepo: ReturnType<typeof makeRepo>;
  let docTypeRepo: ReturnType<typeof makeRepo>;
  let service: VisitorsService;

  const tor = {
    id: '6f1c2b8e-1a2b-4c3d-8e9f-0a1b2c3d4e5f',
    name: 'Transcript of Records',
    fee: 100,
    pagesBased: true,
    expressFee: null,
    documentaryStamps: 0,
    isActive: true,
  };

  beforeEach(() => {
    visitorRepo = makeRepo();
    requestRepo = makeRepo();
    docTypeRepo = makeRepo();
    service = new VisitorsService(
      visitorRepo as never,
      requestRepo as never,
      docTypeRepo as never,
    );
  });

  describe('kioskCheckin', () => {
    it('issues the next queue number of the day in Q-### format', async () => {
      visitorRepo.count.mockResolvedValue(4);
      const result = await service.kioskCheckin({
        visitorName: 'Juan Dela Cruz',
        purpose: VisitorPurpose.PICK_UP,
        visitorType: VisitorType.STUDENT,
      } as never);
      expect(result.queueNumber).toBe('Q-005');
    });

    it('creates a pending document request with a tracking number and assessed fee', async () => {
      docTypeRepo.findOne.mockResolvedValue(tor);
      const result = await service.kioskCheckin({
        visitorName: 'Juan Dela Cruz',
        purpose: VisitorPurpose.DOCUMENT_REQUEST,
        visitorType: VisitorType.ALUMNI,
        documentTypeId: tor.id,
        copies: 2,
        pages: 3,
        requestPurpose: 'Employment Application',
        email: 'juan@example.com',
      } as never);

      expect(result.trackingNumber).toMatch(/^RSMS-\d{8}-\d{4}$/);
      const saved = requestRepo.save.mock.calls[0][0];
      expect(saved.status).toBe(RequestStatus.PENDING);
      expect(saved.copies).toBe(2);
      expect(saved.pages).toBe(3);
      expect(saved.assessedFee).toBe(600);
      expect(saved.purpose).toBe('Employment Application');
      expect(saved.requesterEmail).toBe('juan@example.com');
      expect(visitorRepo.save.mock.calls[0][0].queueStatus).toBe(
        QueueStatus.WAITING,
      );
    });

    it('does not create a request when the document type is inactive or missing', async () => {
      docTypeRepo.findOne.mockResolvedValue(null);
      const result = await service.kioskCheckin({
        visitorName: 'Juan Dela Cruz',
        purpose: VisitorPurpose.DOCUMENT_REQUEST,
        visitorType: VisitorType.STUDENT,
        documentTypeId: tor.id,
      } as never);
      expect(requestRepo.save).not.toHaveBeenCalled();
      expect(result.trackingNumber).toBeNull();
    });

    it('normalises the tracking code a visitor enters for a pick-up', async () => {
      const result = await service.kioskCheckin({
        visitorName: 'Juan Dela Cruz',
        purpose: VisitorPurpose.PICK_UP,
        visitorType: VisitorType.STUDENT,
        trackingNumber: '  rsms-20261211-1234 ',
      } as never);
      expect(result.trackingNumber).toBe('RSMS-20261211-1234');
      expect(requestRepo.save).not.toHaveBeenCalled();
    });

    it('defaults the visitor type to non-student', async () => {
      const result = await service.kioskCheckin({
        visitorName: 'Guest',
        purpose: VisitorPurpose.PICK_UP,
      } as never);
      expect(result.visitorType).toBe(VisitorType.NON_STUDENT);
    });
  });

  describe('counter actions', () => {
    const visitor = (queueStatus: QueueStatus, recallCount = 0) => ({
      id: 'v-1',
      queueNumber: 'Q-001',
      queueStatus,
      recallCount,
    });

    it('marks a waiting visitor as served and records the staff member', async () => {
      visitorRepo.findOne.mockResolvedValue(visitor(QueueStatus.WAITING));
      await service.markServed('v-1', 'staff-1');
      expect(visitorRepo.update).toHaveBeenCalledWith(
        'v-1',
        expect.objectContaining({
          queueStatus: QueueStatus.SERVED,
          servedById: 'staff-1',
        }),
      );
    });

    it('refuses to serve the same number twice', async () => {
      visitorRepo.findOne.mockResolvedValue(visitor(QueueStatus.SERVED));
      await expect(service.markServed('v-1', 'staff-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('skips only a waiting number', async () => {
      visitorRepo.findOne.mockResolvedValue(visitor(QueueStatus.WAITING));
      await service.skip('v-1');
      expect(visitorRepo.update).toHaveBeenCalledWith('v-1', {
        queueStatus: QueueStatus.SKIPPED,
      });

      visitorRepo.findOne.mockResolvedValue(visitor(QueueStatus.SERVED));
      await expect(service.skip('v-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('returns a skipped number to the queue once', async () => {
      visitorRepo.findOne.mockResolvedValue(visitor(QueueStatus.SKIPPED, 0));
      await service.recall('v-1');
      expect(visitorRepo.update).toHaveBeenCalledWith('v-1', {
        queueStatus: QueueStatus.WAITING,
        recallCount: 1,
      });
    });

    it('refuses a second recall', async () => {
      visitorRepo.findOne.mockResolvedValue(visitor(QueueStatus.SKIPPED, 1));
      await expect(service.recall('v-1')).rejects.toThrow(
        /already been recalled once/,
      );
    });

    it('throws Not Found for an unknown visitor', async () => {
      visitorRepo.findOne.mockResolvedValue(null);
      await expect(service.skip('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('getTodayQueue', () => {
    it('counts waiting, skipped and served numbers', async () => {
      visitorRepo.find.mockResolvedValue([
        { queueStatus: QueueStatus.WAITING },
        { queueStatus: QueueStatus.WAITING },
        { queueStatus: QueueStatus.SKIPPED },
        { queueStatus: QueueStatus.SERVED, documentType: { name: 'Diploma' } },
      ]);
      const result = await service.getTodayQueue();
      expect(result).toMatchObject({
        total: 4,
        waiting: 2,
        skipped: 1,
        served: 1,
      });
      expect(result.queue[3].documentTypeName).toBe('Diploma');
    });
  });
});
