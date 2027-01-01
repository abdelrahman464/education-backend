import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsMongoId,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class LessonSolidDto {
  @ApiProperty()
  @IsString()
  shapeId: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  caption: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, number>)
      : {},
  )
  @IsObject()
  params: Record<string, number> = {};

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  glbPath?: string;
}

export class UpsertLessonDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  title: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  explanation: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  formulas: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  examples?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  youtubeUrl?: string;

  @ApiProperty({ type: [LessonSolidDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonSolidDto)
  solids: LessonSolidDto[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsMongoId({ each: true })
  groupIds: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  order?: number;

  @ApiPropertyOptional({ enum: ['draft', 'published'] })
  @IsOptional()
  @IsIn(['draft', 'published'])
  status?: 'draft' | 'published';
}
