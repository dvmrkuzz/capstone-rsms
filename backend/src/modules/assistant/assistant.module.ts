import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentType } from '../../database/entities/document-type.entity';
import { Announcement } from '../../database/entities/announcement.entity';
import { FaqModule } from '../faq/faq.module';
import { ServicesModule } from '../services/services.module';
import { InquiryModule } from '../inquiry/inquiry.module';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { IngestionService } from './ingestion.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([DocumentType, Announcement]),
    FaqModule,
    ServicesModule,
    InquiryModule,
  ],
  controllers: [AssistantController],
  providers: [AssistantService, IngestionService],
  exports: [IngestionService],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class -- NestJS modules are configured by the @Module decorator, so the class body is empty by design
export class AssistantModule {}