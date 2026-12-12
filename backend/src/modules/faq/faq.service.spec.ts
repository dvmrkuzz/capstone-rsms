import { NotFoundException } from '@nestjs/common';
import { FaqService } from './faq.service';

describe('FaqService', () => {
  let repo: Record<string, jest.Mock>;
  let service: FaqService;

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn((v) => Promise.resolve({ id: 'f-1', isActive: true, ...v })),
      update: jest.fn(() => Promise.resolve({ affected: 1 })),
      delete: jest.fn(() => Promise.resolve({ affected: 1 })),
    };
    service = new FaqService(repo as never);
  });

  it('creates an FAQ with a default sort order of 0', async () => {
    const saved = await service.create(
      {
        question: 'How do I request a TOR?',
        answer: 'Use the kiosk at the Registrar.',
      },
      { id: 'staff-1' } as never,
    );
    expect(saved.sortOrder).toBe(0);
    expect(saved.createdById).toBe('staff-1');
  });

  it('can hide an FAQ by setting it inactive', async () => {
    repo.findOne.mockResolvedValue({ id: 'f-1', isActive: false });
    await service.update('f-1', { isActive: false });
    expect(repo.update).toHaveBeenCalledWith('f-1', { isActive: false });
  });

  it('deletes an FAQ', async () => {
    repo.findOne.mockResolvedValue({ id: 'f-1' });
    await expect(service.remove('f-1')).resolves.toEqual({
      message: 'FAQ deleted successfully',
    });
  });

  it('throws Not Found for a missing FAQ', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.remove('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
