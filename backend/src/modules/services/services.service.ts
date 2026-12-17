/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import {
    Injectable, NotFoundException,
    BadRequestException, ForbiddenException,
  } from '@nestjs/common';
  import { InjectRepository } from '@nestjs/typeorm';
  import { FindOptionsWhere, Repository } from 'typeorm';
  import {
    ServiceRequest,
    RequestStatus,
  } from '../../database/entities/service-request.entity';
  import { DocumentType } from '../../database/entities/document-type.entity';
  import { User, UserRole } from '../../database/entities/user.entity';
  import { CreateServiceRequestDto, UpdateStatusDto } from './dto';
  import { AuditService } from '../audit/audit.service';
  import { AuditAction } from '../../database/entities/audit-log.entity';
  
  @Injectable()
  export class ServicesService {
    constructor(
      @InjectRepository(ServiceRequest)
      private readonly requestRepository: Repository<ServiceRequest>,
      @InjectRepository(DocumentType)
      private readonly documentTypeRepository: Repository<DocumentType>,
      private readonly auditService: AuditService,
    ) {}
  
    private generateTrackingNumber(): string {
      const date = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const random = Math.floor(Math.random() * 9000 + 1000);
      return `RSMS-${year}${month}${day}-${random}`;
    }
  
    private sanitizeRequest(request: ServiceRequest) {
      const { user: relatedUser, ...rest } = request;
      // Nullable relation: kiosk (walk-in) requests have no user account.
      const user: ServiceRequest['user'] | null = relatedUser;
      return {
        ...rest,
        user: user
          ? {
              id: user.id,
              firstName: user.firstName,
              lastName: user.lastName,
              email: user.email,
              studentId: user.studentId,
              role: user.role,
            }
          : null,
      };
    }
  
    async findAll(
      page = 1,
      limit = 10,
      status?: RequestStatus,
      userId?: string,
    ) {
      const skip = (page - 1) * limit;
      const where: FindOptionsWhere<ServiceRequest> = {};
      if (status) where.status = status;
      if (userId) where.userId = userId;
  
      const [requests, total] = await this.requestRepository.findAndCount({
        where,
        skip,
        take: limit,
        order: { requestedAt: 'DESC' },
        relations: { user: true, documentType: true },
      });
  
      return {
        data: requests.map((r) => this.sanitizeRequest(r)),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    }
  
    async findOne(id: string) {
      const request = await this.requestRepository.findOne({
        where: { id },
        relations: { user: true, documentType: true },
      });
      if (!request) throw new NotFoundException('Service request not found');
      return this.sanitizeRequest(request);
    }
  
    async findByTracking(trackingNumber: string) {
      const request = await this.requestRepository.findOne({
        where: { trackingNumber },
        relations: { documentType: true },
      });
      if (!request) throw new NotFoundException('Tracking number not found');
      return this.toPublicTrackingView(request);
    }

    /**
     * The tracking endpoint is public and tracking numbers follow a short,
     * predictable pattern, so it returns only what the Portal's Track page
     * shows. The requester's name, email, student ID and account id are left
     * out so that guessing a tracking number reveals no personal data.
     */
    private toPublicTrackingView(request: ServiceRequest) {
      // The relation can be missing at runtime (e.g. a deleted document type).
      const documentType = request.documentType as
        | ServiceRequest['documentType']
        | null;
      return {
        trackingNumber: request.trackingNumber,
        status: request.status,
        documentType: documentType ? { name: documentType.name } : null,
        copies: request.copies,
        pages: request.pages,
        isExpress: request.isExpress,
        purpose: request.purpose,
        assessedFee: request.assessedFee,
        remarks: request.remarks,
        rejectionReason: request.rejectionReason,
        requestedAt: request.requestedAt,
        completedAt: request.completedAt,
        updatedAt: request.updatedAt,
      };
    }
  
     async findMyRequests(user: User, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    // Match requests linked to this account (userId) OR made at the kiosk
    // with this user's email (requesterEmail).
    const qb = this.requestRepository
      .createQueryBuilder('req')
      .leftJoinAndSelect('req.user', 'user')
      .leftJoinAndSelect('req.documentType', 'documentType')
      .where('req.user_id = :userId', { userId: user.id });

    // Kiosk requests carry only a typed-in email, so they are matched by email
    // only for accounts whose email Google has verified. A password account
    // registered with someone else's email must not see that person's
    // kiosk requests.
    if (user.email && user.googleId) {
      qb.orWhere('req.requester_email = :email', { email: user.email });
    }

    const [requests, total] = await qb
      .orderBy('req.requested_at', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      data: requests.map((r) => this.sanitizeRequest(r)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
  
    async create(
      dto: CreateServiceRequestDto,
      user: User,
    ): Promise<ServiceRequest> {
      const documentType = await this.documentTypeRepository.findOne({
        where: { id: dto.documentTypeId, isActive: true },
      });
  
      if (!documentType) {
        throw new NotFoundException('Document type not found or unavailable');
      }
  
      const trackingNumber = this.generateTrackingNumber();
  
      const request = this.requestRepository.create({
        userId: user.id,
        documentTypeId: dto.documentTypeId,
        purpose: dto.purpose,
        copies: dto.copies,
        remarks: dto.remarks,
        trackingNumber,
        status: RequestStatus.PENDING,
      });
  
      const saved = await this.requestRepository.save(request);
  
      await this.auditService.log({
        userId: user.id,
        action: AuditAction.CREATE,
        entityName: 'service_requests',
        entityId: saved.id,
        newValue: {
          trackingNumber,
          documentType: documentType.name,
          copies: dto.copies,
        },
        description: `New service request created: ${trackingNumber}`,
      });
  
      return saved;
    }
  
    async updateStatus(
      id: string,
      dto: UpdateStatusDto,
      staff: User,
    ) {
      const request = await this.requestRepository.findOne({
        where: { id },
        relations: { user: true, documentType: true },
      });
      if (!request) throw new NotFoundException('Service request not found');
  
      this.validateStatusTransition(request.status, dto.status);
  
      const oldStatus = request.status;
  
      const updateData = {
        status: dto.status,
        ...(dto.remarks && { remarks: dto.remarks }),
        ...(dto.rejectionReason && { rejectionReason: dto.rejectionReason }),
        ...(dto.status === RequestStatus.RELEASED && {
          completedAt: new Date(),
        }),
      };
  
      await this.requestRepository.update(id, updateData);
  
      const auditActionMap: Partial<Record<RequestStatus, AuditAction>> = {
        [RequestStatus.RELEASED]: AuditAction.RELEASE,
        [RequestStatus.REJECTED]: AuditAction.REJECT,
        [RequestStatus.PROCESSING]: AuditAction.APPROVE,
      };
  
      await this.auditService.log({
        userId: staff.id,
        action: auditActionMap[dto.status] ?? AuditAction.UPDATE,
        entityName: 'service_requests',
        entityId: id,
        oldValue: { status: oldStatus },
        newValue: { status: dto.status, remarks: dto.remarks },
        description: `Request ${request.trackingNumber} status: ${oldStatus} → ${dto.status}`,
      });
  
      return this.findOne(id);
    }
  
    async cancel(id: string, user: User) {
      const request = await this.requestRepository.findOne({
        where: { id },
      });
      if (!request) throw new NotFoundException('Service request not found');
  
      if (request.userId !== user.id && user.role === UserRole.STUDENT) {
        throw new ForbiddenException('You can only cancel your own requests');
      }
  
      if (![RequestStatus.PENDING, RequestStatus.PROCESSING].includes(request.status)) {
        throw new BadRequestException(
          'Only pending or processing requests can be cancelled',
        );
      }
  
      await this.requestRepository.update(id, {
        status: RequestStatus.CANCELLED,
      });
  
      await this.auditService.log({
        userId: user.id,
        action: AuditAction.UPDATE,
        entityName: 'service_requests',
        entityId: id,
        oldValue: { status: request.status },
        newValue: { status: RequestStatus.CANCELLED },
        description: `Request ${request.trackingNumber} cancelled`,
      });
  
      return this.findOne(id);
    }
  
    private validateStatusTransition(
      current: RequestStatus,
      next: RequestStatus,
    ): void {
      const validTransitions: Record<RequestStatus, RequestStatus[]> = {
        [RequestStatus.PENDING]: [
          RequestStatus.PROCESSING,
          RequestStatus.FORWARDED_TO_MAIN,
          RequestStatus.CANCELLED,
          RequestStatus.REJECTED,
        ],
        [RequestStatus.PROCESSING]: [
          RequestStatus.READY_FOR_PICKUP,
          RequestStatus.FORWARDED_TO_MAIN,
          RequestStatus.CANCELLED,
          RequestStatus.REJECTED,
        ],
        [RequestStatus.FORWARDED_TO_MAIN]: [
          RequestStatus.READY_FOR_PICKUP,
          RequestStatus.CANCELLED,
          RequestStatus.REJECTED,
        ],
        [RequestStatus.READY_FOR_PICKUP]: [RequestStatus.RELEASED],
        [RequestStatus.RELEASED]: [],
        [RequestStatus.CANCELLED]: [],
        [RequestStatus.REJECTED]: [],
      };
  
      if (!validTransitions[current].includes(next)) {
        throw new BadRequestException(
          `Cannot transition from "${current}" to "${next}"`,
        );
      }
    }
  }