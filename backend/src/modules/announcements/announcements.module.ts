import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementsController } from './announcements.controller';
import { Announcement } from '../../database/entities/announcement.entity';
import { AssistantModule } from '../assistant/assistant.module';

@Module({
  imports: [TypeOrmModule.forFeature([Announcement]), AssistantModule],
  controllers: [AnnouncementsController],
  providers: [AnnouncementsService],
  exports: [AnnouncementsService],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class -- NestJS modules are configured by the @Module decorator, so the class body is empty by design
export class AnnouncementsModule {}