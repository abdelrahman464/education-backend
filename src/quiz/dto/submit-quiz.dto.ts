import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsInt } from 'class-validator';

export class SubmitQuizDto {
  @ApiProperty({ type: [Number] })
  @IsArray()
  @IsInt({ each: true })
  answers: number[];
}
