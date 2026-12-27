import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId } from 'class-validator';

export class UpdateStudentDto {
  @ApiProperty()
  @IsMongoId()
  groupId: string;
}
