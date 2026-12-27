import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class StudentLoginDto {
  @ApiProperty({ example: 'G-7K2M' })
  @IsString()
  @MinLength(4)
  groupCode: string;

  @ApiProperty({ example: 'ST-4F9Q' })
  @IsString()
  @MinLength(4)
  studentCode: string;
}
