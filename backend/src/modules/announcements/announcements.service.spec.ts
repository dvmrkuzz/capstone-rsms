import { NotFoundException } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementTarget } from '../../database/entities/announcement.entity';

describe('AnnouncementsService', () => {
  let repo: Record<string, jest.Mock>;
  let ingestion: { refresh: jest.Mock };
  let service: AnnouncementsService;

  beforeEach(() => {
    repo = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn((v) => Promise.resolve({ id: 'a-1', isActive: true, ...v })),
      update: jest.fn(() => Promise.resolve({ affected: 1 })),
      delete: jest.fn(() => Promise.resolve({ affected: 1 })),
    };
    ingestion = { refresh: jest.fn(() => Promise.resolve(undefined)) };
    service = new AnnouncementsService(repo as never, ingestion as never);
  });

  it('creates an announcement and refreshes the assistant knowledge base', async () => {
    const saved = await service.create(
      {
        title: 'Enrollment schedule',
        content: 'Enrollment for the second semester starts Monday.',
        target: AnnouncementTarget.ALL,
        imageBase64List: ['data:image/png;base64,AAAA'],
      },
      { id: 'staff-1' } as never,
    );
    expect(saved.createdById).toBe('staff-1');
    expect(saved.imageBase64List).toBe(
      JSON.stringify(['data:image/png;base64,AAAA']),
    );
    expect(ingestion.refresh).toHaveBeenCalled();
  });

  it('shows only announcements that have not expired on the public portal', async () => {
    const past = new Date(Date.now() - 86_400_000);
    const future = new Date(Date.now() + 86_400_000);
    repo.find.mockResolvedValue([
      { id: 'no-expiry', expiresAt: null },
      { id: 'expired', expiresAt: past },
      { id: 'current', expiresAt: future },
    ]);
    const result = await service.findActive();
    expect(result.map((a) => a.id)).toEqual(['no-expiry', 'current']);
    expect(repo.find.mock.calls[0][0].where).toEqual({ isActive: true });
  });

  it('deactivates without deleting', async () => {
    repo.findOne.mockResolvedValue({ id: 'a-1' });
    await service.deactivate('a-1');
    expect(repo.update).toHaveBeenCalledWith('a-1', { isActive: false });
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('deletes permanently', async () => {
    repo.findOne.mockResolvedValue({ id: 'a-1' });
    await service.remove('a-1');
    expect(repo.delete).toHaveBeenCalledWith('a-1');
  });

  it('throws Not Found when editing a missing announcement', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(
      service.update('missing', { title: 'New title' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
