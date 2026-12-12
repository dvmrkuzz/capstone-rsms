import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class FeedbackDto {
  @IsBoolean()
  isHelpful: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  feedbackNote?: string;
}