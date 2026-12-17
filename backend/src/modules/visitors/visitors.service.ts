/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository, Between } from 'typeorm';
import {
  VisitorLog,
  VisitorType,
  VisitorPurpose,
  QueueStatus,
} from '../../database/entities/visitor-log.entity';
import { ServiceRequest, RequestStatus } from '../../database/entities/service-request.entity';
import { assessFees } from '../services/fee-assessment';
import { DocumentType } from '../../database/entities/document-type.entity';
import { KioskCheckinDto, AssessFeesDto } from './dto';
import { blankToUndefined } from '../../common/utils/user-fields';

@Injectable()
export class VisitorsService {
  constructor(
    @InjectRepository(VisitorLog)
    private readonly visitorRepository: Repository<VisitorLog>,
    @InjectRepository(ServiceRequest)
    private readonly requestRepository: Repository<ServiceRequest>,
    @InjectRepository(DocumentType)
    private readonly documentTypeRepository: Repository<DocumentType>,
  ) {}

  private async generateQueueNumber(): Promise<string> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const count = await this.visitorRepository.count({
      where: { timeIn: Between(today, tomorrow) },
    });

    const number = String(count + 1).padStart(3, '0');
    return `Q-${number}`;
  }

  private generateTrackingNumber(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 9000 + 1000);
    return `RSMS-${year}${month}${day}-${random}`;
  }

  /**
   * Creates the service request for a kiosk document request and returns its
   * new tracking number, or undefined when no active document type was chosen.
   */
  private async createKioskRequest(
    dto: KioskCheckinDto,
  ): Promise<string | undefined> {
    if (!dto.documentTypeId) return undefined;

    const docType = await this.documentTypeRepository.findOne({
      where: { id: dto.documentTypeId, isActive: true },
    });
    if (!docType) return undefined;

    const trackingNumber = this.generateTrackingNumber();
    const copies = dto.copies ?? 1;
    const pages = docType.pagesBased ? (dto.pages ?? null) : null;
    const isExpress = dto.isExpress ?? false;

    const serviceRequest = this.requestRepository.create({
      documentTypeId: dto.documentTypeId,
      status: RequestStatus.PENDING,
      // Persist the quantity and reason the visitor actually entered at the
      // kiosk instead of defaulting them; previously both were discarded and
      // survived only as free text inside `remarks`.
      copies,
      pages,
      isExpress,
      // Record what the visitor was quoted, so a later change to the fee
      // schedule does not alter the amount shown on their slip.
      assessedFee: assessFees(docType, copies, pages, isExpress).total,
      purpose: blankToUndefined(dto.requestPurpose) ?? 'Walk-in kiosk request',
      trackingNumber,
      remarks: dto.notes,
      requesterEmail: dto.email ?? null,
    });

    await this.requestRepository.save(serviceRequest);
    return trackingNumber;
  }

  async kioskCheckin(dto: KioskCheckinDto) {
    const queueNumber = await this.generateQueueNumber();

    // Document requests generate a new tracking number; pick-ups carry the
    // tracking number the visitor presents at the kiosk.
    let trackingNumber: string | undefined =
      dto.purpose === VisitorPurpose.PICK_UP
        ? blankToUndefined(dto.trackingNumber)?.toUpperCase()
        : undefined;

    if (dto.purpose === VisitorPurpose.DOCUMENT_REQUEST) {
      trackingNumber = await this.createKioskRequest(dto);
    }

    // The DTO requires visitorType, but the service is also called directly
    // (e.g. in tests), so keep the documented default.
    const visitorType =
      (dto.visitorType as VisitorType | undefined) ?? VisitorType.NON_STUDENT;

    const visitor = this.visitorRepository.create({
      queueNumber,
      visitorName: dto.visitorName,
      contactNumber: dto.contactNumber,
      studentId: dto.studentId,
      purpose: dto.purpose,
      visitorType,
      documentTypeId: dto.documentTypeId,
      trackingNumber,
      timeIn: new Date(),
      queueStatus: QueueStatus.WAITING,
    });

    await this.visitorRepository.save(visitor);

    return {
      queueNumber,
      trackingNumber: trackingNumber ?? null,
      visitorName: dto.visitorName,
      purpose: dto.purpose,
      visitorType,
      message: dto.purpose === 'document_request'
        ? 'Your request has been submitted. Please wait for your queue number to be called.'
        : 'Please wait for your queue number to be called.',
    };
  }

  async findAll(page = 1, limit = 20, date?: string) {
    const skip = (page - 1) * limit;
    const where: FindOptionsWhere<VisitorLog> = {};

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      where.timeIn = Between(start, end);
    }

    const [visitors, total] = await this.visitorRepository.findAndCount({
      where,
      skip,
      take: limit,
      order: { timeIn: 'DESC' },
      relations: { servedBy: true },
    });

    return {
      data: visitors.map((v) => {
        // Nullable relation: not set until a staff member serves the visitor.
        const servedBy = v.servedBy as VisitorLog['servedBy'] | null;
        return {
          ...v,
          servedBy: servedBy
            ? {
                id: servedBy.id,
                firstName: servedBy.firstName,
                lastName: servedBy.lastName,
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

  async findOne(id: string): Promise<VisitorLog> {
    const visitor = await this.visitorRepository.findOne({
      where: { id },
      relations: { servedBy: true },
    });
    if (!visitor) throw new NotFoundException('Visitor log not found');
    return visitor;
  }

  async markServed(id: string, staffId: string): Promise<VisitorLog> {
    const visitor = await this.findOne(id);
    if (visitor.queueStatus === QueueStatus.SERVED) {
      throw new BadRequestException('This queue number has already been served.');
    }
    await this.visitorRepository.update(id, {
      queueStatus: QueueStatus.SERVED,
      servedById: staffId,
      timeOut: new Date(),
    });
    return this.findOne(id);
  }

  /**
   * Records that a queue number was called but the visitor was not
   * present. The record is not marked served and receives no time_out,
   * so skipped numbers are excluded from the served count.
   */
  async skip(id: string): Promise<VisitorLog> {
    const visitor = await this.findOne(id);
    if (visitor.queueStatus !== QueueStatus.WAITING) {
      throw new BadRequestException(
        'Only a waiting queue number can be skipped.',
      );
    }
    await this.visitorRepository.update(id, {
      queueStatus: QueueStatus.SKIPPED,
    });
    return this.findOne(id);
  }

  /**
   * Returns a skipped number to the queue when the visitor comes back.
   * The visitor keeps the queue number already printed on the slip, and
   * because the queue is ordered by time of arrival the number returns
   * to its original position. One recall is allowed per visitor, which
   * mirrors the single final call used at service counters.
   */
  async recall(id: string): Promise<VisitorLog> {
    const visitor = await this.findOne(id);
    if (visitor.queueStatus !== QueueStatus.SKIPPED) {
      throw new BadRequestException(
        'Only a skipped queue number can be returned to the queue.',
      );
    }
    if (visitor.recallCount >= 1) {
      throw new BadRequestException(
        'This queue number has already been recalled once. The visitor must register again.',
      );
    }
    await this.visitorRepository.update(id, {
      queueStatus: QueueStatus.WAITING,
      recallCount: visitor.recallCount + 1,
    });
    return this.findOne(id);
  }

  async getTodayQueue() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const visitors = await this.visitorRepository.find({
      where: { timeIn: Between(today, tomorrow) },
      order: { timeIn: 'ASC' },
      relations: { documentType: true },
    });

    return {
      queue: visitors.map((v) => ({
        ...v,
        documentTypeName: v.documentType?.name ?? null,
        documentType: undefined,
      })),
      total: visitors.length,
      waiting: visitors.filter(v => v.queueStatus === QueueStatus.WAITING).length,
      skipped: visitors.filter(v => v.queueStatus === QueueStatus.SKIPPED).length,
      served: visitors.filter(v => v.queueStatus === QueueStatus.SERVED).length,
    };
  }

  getPublicDocumentTypes() {
    return this.documentTypeRepository.find({
      where: { isActive: true },
      order: { name: 'ASC' },
    });
  }

  /**
   * Works out the fees payable for a prospective document request without
   * recording anything. Used by the kiosk so the visitor sees the amount
   * before confirming.
   */
  async assessRequestFees(dto: AssessFeesDto) {
    const docType = await this.documentTypeRepository.findOne({
      where: { id: dto.documentTypeId, isActive: true },
    });
    if (!docType) {
      throw new NotFoundException('Document type not found.');
    }
    const copies = dto.copies ?? 1;
    const pages = docType.pagesBased ? (dto.pages ?? null) : null;
    return {
      documentType: docType.name,
      copies,
      pages,
      isExpress: dto.isExpress ?? false,
      ...assessFees(docType, copies, pages, dto.isExpress ?? false),
    };
  }

  getDocumentTypes() {
  return this.documentTypeRepository.find({
    where: { isActive: true },
    order: { name: 'ASC' },
  });
}

  async getTodayStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const total = await this.visitorRepository.count({
      where: { timeIn: Between(today, tomorrow) },
    });

    const stillWaiting = await this.visitorRepository
      .createQueryBuilder('v')
      .where('v.time_in BETWEEN :start AND :end', { start: today, end: tomorrow })
      .andWhere("v.queue_status = 'waiting'")
      .getCount();

    return { totalToday: total, currentlyInside: stillWaiting };
  }
}