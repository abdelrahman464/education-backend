import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class AttachmentDto {
  @ApiPropertyOptional({ enum: ['none', 'image', 'solid'] })
  @IsOptional()
  @IsIn(['none', 'image', 'solid'])
  kind?: 'none' | 'image' | 'solid';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imagePath?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  snapshotPath?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  shapeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  params?: Record<string, number>;

  @ApiPropertyOptional({ enum: ['static', 'rotatable'] })
  @IsOptional()
  @IsIn(['static', 'rotatable'])
  display?: 'static' | 'rotatable';

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  visibleLabels?: string[];
}

export class CopyLessonQuestionsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lessonId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  setId?: string;
}

export class SaveQuestionsAsSetDto {
  @ApiPropertyOptional()
  @IsString()
  @MinLength(1)
  name: string;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  questionIds: string[];
}

export class ReorderQuestionsDto {
  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  ids: string[];
}
