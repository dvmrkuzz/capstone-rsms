/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import {
  Announcement,
  AnnouncementTarget,
} from '../../database/entities/announcement.entity';
import { User } from '../../database/entities/user.entity';
import { CreateAnnouncementDto, UpdateAnnouncementDto } from './dto';
import { IngestionService } from '../assistant/ingestion.service';

@Injectable()
export class AnnouncementsService {
  constructor(
    @InjectRepository(Announcement)
    private readonly announcementRepository: Repository<Announcement>,
    private readonly ingestionService: IngestionService,
  ) {}

  /**
   * Re-indexes the assistant's knowledge base after an announcement changes,
   * so the public inquiry assistant can answer questions about it immediately.
   * Deliberately not awaited by the callers: indexing must never delay or fail
   * the registrar's save operation.
   */
  private reindexAssistant(): void {
    void this.ingestionService.refresh();
  }

  async findAll(page = 1, limit = 10, target?: AnnouncementTarget) {
    const skip = (page - 1) * limit;
    const where: FindOptionsWhere<Announcement> = {};
    if (target) where.target = target;

    const [announcements, total] = await this.announcementRepository.findAndCount({
      where,
      skip,
      take: limit,
      order: { createdAt: 'DESC' },
      relations: { createdBy: true },
    });

    return {
      data: announcements.map((a) => {
        // Left-joined relation: null if the author account was deleted.
        const createdBy = a.createdBy as Announcement['createdBy'] | null;
        return {
          ...a,
          createdBy: createdBy
            ? {
                id: createdBy.id,
                firstName: createdBy.firstName,
                lastName: createdBy.lastName,
              }
            : null,
        };
      }),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findActive(target?: AnnouncementTarget) {
    const now = new Date();
    const where: FindOptionsWhere<Announcement> = {
      isActive: true,
    };
    if (target) where.target = target;

    const announcements = await this.announcementRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });

    return announcements.filter(
      // expires_at is a nullable column: null means "never expires".
      (a) => {
        const expiresAt = a.expiresAt as Date | null;
        return !expiresAt || new Date(expiresAt) > now;
      },
    );
  }

  async findOne(id: string): Promise<Announcement> {
    const announcement = await this.announcementRepository.findOne({
      where: { id },
      relations: { createdBy: true },
    });
    if (!announcement) throw new NotFoundException('Announcement not found');
    return announcement;
  }

  async create(dto: CreateAnnouncementDto, user: User): Promise<Announcement> {
        const announcement = this.announcementRepository.create({
      title: dto.title,
      content: dto.content,
      target: dto.target,
      createdById: user.id,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      imageBase64: dto.imageBase64 ?? null,
      imageBase64List: dto.imageBase64List ? JSON.stringify(dto.imageBase64List) : null,
    });
    const saved = await this.announcementRepository.save(announcement);
    this.reindexAssistant();
    return saved;
  }

  async update(id: string, dto: UpdateAnnouncementDto): Promise<Announcement> {
    await this.findOne(id); // throws NotFoundException if it does not exist
    await this.announcementRepository.update(id, {
      ...(dto.title && { title: dto.title }),
      ...(dto.content && { content: dto.content }),
      ...(dto.target && { target: dto.target }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      ...(dto.expiresAt && { expiresAt: new Date(dto.expiresAt) }),
      ...(dto.imageBase64 !== undefined && { imageBase64: dto.imageBase64 }),
      ...(dto.imageBase64List !== undefined && { imageBase64List: JSON.stringify(dto.imageBase64List) }),

    });
    this.reindexAssistant();
    return this.findOne(id);
  }

  async deactivate(id: string): Promise<{ message: string }> {
    await this.findOne(id);
    await this.announcementRepository.update(id, { isActive: false });
    this.reindexAssistant();
    return { message: 'Announcement deactivated' };
  }
  
  async remove(id: string): Promise<{ message: string }> {
    await this.findOne(id);
    await this.announcementRepository.delete(id);
    this.reindexAssistant();
    return { message: 'Announcement deleted' };
  }
}