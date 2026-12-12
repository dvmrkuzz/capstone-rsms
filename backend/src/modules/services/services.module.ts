import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServicesService } from './services.service';
import { ServicesController } from './services.controller';
import { ServiceRequest } from '../../database/entities/service-request.entity';
import { DocumentType } from '../../database/entities/document-type.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ServiceRequest, DocumentType]),
  ],
  controllers: [ServicesController],
  providers: [ServicesService],
  exports: [ServicesService],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class -- NestJS modules are configured by the @Module decorator, so the class body is empty by design
export class ServicesModule {}