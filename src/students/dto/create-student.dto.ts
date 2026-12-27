import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId } from 'class-validator';

export class CreateStudentDto {
  @ApiProperty()
  @IsMongoId()
  groupId: string;
}
