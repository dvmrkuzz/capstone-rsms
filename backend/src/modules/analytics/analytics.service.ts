/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { ServiceRequest, RequestStatus } from '../../database/entities/service-request.entity';
import { VisitorLog } from '../../database/entities/visitor-log.entity';
import type { DocumentType } from '../../database/entities/document-type.entity';
import { User, UserRole } from '../../database/entities/user.entity';

export type FullAnalytics = Awaited<
  ReturnType<AnalyticsService['getFullAnalytics']>
>;

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestRepository: Repository<ServiceRequest>,
    @InjectRepository(VisitorLog)
    private readonly visitorRepository: Repository<VisitorLog>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async getFullAnalytics() {
    const [
      requestStats,
      documentStats,
      visitorStats,
      peakDays,
      monthlyTrend,
      userStats,
    ] = await Promise.all([
      this.getRequestStats(),
      this.getDocumentStats(),
      this.getVisitorStats(),
      this.getPeakDays(),
      this.getMonthlyTrend(),
      this.getUserStats(),
    ]);

    return {
      requestStats,
      documentStats,
      visitorStats,
      peakDays,
      monthlyTrend,
      userStats,
      generatedAt: new Date().toISOString(),
    };
  }

  async getRequestStats() {
    const total = await this.requestRepository.count();
    const pending = await this.requestRepository.count({ where: { status: RequestStatus.PENDING } });
    const processing = await this.requestRepository.count({ where: { status: RequestStatus.PROCESSING } });
    const ready = await this.requestRepository.count({ where: { status: RequestStatus.READY_FOR_PICKUP } });
    const released = await this.requestRepository.count({ where: { status: RequestStatus.RELEASED } });
    const cancelled = await this.requestRepository.count({ where: { status: RequestStatus.CANCELLED } });
    const rejected = await this.requestRepository.count({ where: { status: RequestStatus.REJECTED } });

    const completionRate = total > 0 ? Math.round((released / total) * 100) : 0;
    const pendingRate = total > 0 ? Math.round(((pending + processing) / total) * 100) : 0;

    return {
      total,
      byStatus: { pending, processing, ready, released, cancelled, rejected },
      completionRate,
      pendingRate,
    };
  }

  async getDocumentStats() {
    const requests = await this.requestRepository.find({
      relations: { documentType: true },
    });

    const countMap = new Map<string, { name: string; count: number; released: number }>();

    for (const req of requests) {
      // The relation can be missing at runtime (e.g. a deleted document type).
      const documentType = req.documentType as DocumentType | null | undefined;
      if (!documentType) continue;
      const key = req.documentTypeId;
      let entry = countMap.get(key);
      if (!entry) {
        entry = { name: documentType.name, count: 0, released: 0 };
        countMap.set(key, entry);
      }
      entry.count++;
      if (req.status === RequestStatus.RELEASED) {
        entry.released++;
      }
    }

    const sorted = [...countMap.values()].sort((a, b) => b.count - a.count);
    return sorted;
  }

  async getVisitorStats() {
    const total = await this.visitorRepository.count();

    const purposeGroups = await this.visitorRepository
      .createQueryBuilder('v')
      .select('v.purpose', 'purpose')
      .addSelect('COUNT(*)', 'count')
      .groupBy('v.purpose')
      .getRawMany();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayCount = await this.visitorRepository.count({
      where: { timeIn: Between(today, tomorrow) },
    });

    return {
      total,
      today: todayCount,
      byPurpose: purposeGroups.map(p => ({
        purpose: p.purpose,
        count: Number.parseInt(p.count),
      })),
    };
  }

  async getPeakDays() {
    const requests = await this.requestRepository.find({
      order: { requestedAt: 'ASC' },
    });

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayCounts: Record<string, number> = {};
    dayNames.forEach((d) => (dayCounts[d] = 0));

    // Also count requests per specific calendar date (local time),
    // so we can report the single busiest day, not just the busiest weekday.
    const dateCounts: Record<string, number> = {};

    for (const req of requests) {
      const d = new Date(req.requestedAt);
      dayCounts[dayNames[d.getDay()]]++;

      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      dateCounts[key] = (dateCounts[key] ?? 0) + 1;
    }

    // Busiest weekday across all records (the recurring pattern).
    const byWeekday = Object.entries(dayCounts)
      .map(([day, count]) => ({ day, count }))
      .sort((a, b) => b.count - a.count);

    // The single calendar date with the most requests (a concrete peak).
    let peakDate: { date: string; count: number } | null = null;
    for (const [date, count] of Object.entries(dateCounts)) {
      if (!peakDate || count > peakDate.count) {
        peakDate = { date, count };
      }
    }

    return { byWeekday, peakDate };
  }

  async getMonthlyTrend() {
    const requests = await this.requestRepository.find({
      order: { requestedAt: 'ASC' },
    });
  
    const monthMap = new Map<string, { month: string; requests: number; released: number }>();
  
    for (const req of requests) {
      const date = new Date(req.requestedAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const label = date.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  
      let entry = monthMap.get(key);
      if (!entry) {
        entry = { month: label, requests: 0, released: 0 };
        monthMap.set(key, entry);
      }
      entry.requests++;
      if (req.status === RequestStatus.RELEASED) {
        entry.released++;
      }
    }
  
    return [...monthMap.values()].slice(-6);
  }

  async getUserStats() {
    const total = await this.userRepository.count();
    const active = await this.userRepository.count({ where: { isActive: true } });
    const students = await this.userRepository.count({ where: { role: UserRole.STUDENT } });
    const staff = await this.userRepository.count({ where: { role: UserRole.STAFF } });
    const admins = await this.userRepository.count({ where: { role: UserRole.ADMIN } });

    return { total, active, students, staff, admins };
  }
}