/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import {
  Controller, Get, Post, Patch, Body,
  Param, Query, UseGuards, ParseUUIDPipe,
  ParseIntPipe, DefaultValuePipe, Request,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { VisitorsService } from './visitors.service';
import { KioskCheckinDto, AssessFeesDto } from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { User, UserRole } from '../../database/entities/user.entity';

@Controller('visitors')
export class VisitorsController {
  constructor(private readonly visitorsService: VisitorsService) {}

  @Get('document-types')
  getPublicDocumentTypes() {
    return this.visitorsService.getPublicDocumentTypes();
  }

  @Post('assess-fees')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  assessFees(@Body() dto: AssessFeesDto) {
    return this.visitorsService.assessRequestFees(dto);
  }

  // Public kiosk endpoint that writes to the database: capped so a script
  // cannot flood the queue, but high enough for a busy kiosk.
  @Post('checkin')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  kioskCheckin(@Body() dto: KioskCheckinDto) {
    return this.visitorsService.kioskCheckin(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('date') date?: string,
  ) {
    return this.visitorsService.findAll(page, limit, date);
  }

  @Get('stats/today')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  getTodayStats() {
    return this.visitorsService.getTodayStats();
  }

  @Get('queue/today')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  getTodayQueue() {
    return this.visitorsService.getTodayQueue();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.visitorsService.findOne(id);
  }

  @Patch(':id/serve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  markServed(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: User },
  ) {
    return this.visitorsService.markServed(id, req.user.id);
  }

  /** Called but not present: advance the queue without recording a service. */
  @Patch(':id/skip')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  skip(@Param('id', ParseUUIDPipe) id: string) {
    return this.visitorsService.skip(id);
  }

  /** The visitor came back: return the skipped number to the queue. */
  @Patch(':id/recall')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  recall(@Param('id', ParseUUIDPipe) id: string) {
    return this.visitorsService.recall(id);
  }
}