import { IsString, IsEnum, IsOptional, IsUUID, MinLength, MaxLength } from 'class-validator';
import { InquiryInterface } from '../../../database/entities/inquiry.entity';

export class CreateInquiryDto {
  @IsString()
  @MaxLength(100)
  sessionId: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  question: string;

  @IsEnum(InquiryInterface)
  interface: InquiryInterface;
}