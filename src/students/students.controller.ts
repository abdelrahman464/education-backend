import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { CreateStudentDto } from './dto/create-student.dto';
import { ListStudentsDto } from './dto/list-students.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { UsageService } from '../usage/usage.service';
import { StudentsService } from './students.service';

@ApiTags('students')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Roles('admin')
@Controller('admin/students')
export class StudentsController {
  constructor(
    private readonly students: StudentsService,
    private readonly usage: UsageService,
  ) {}

  @Get()
  list(@Query() query: ListStudentsDto) {
    return this.students.list(query);
  }

  @Get(':id')
  profile(@Param('id') id: string) {
    return this.usage.studentSummary(id);
  }

  @Post()
  create(@Body() dto: CreateStudentDto) {
    return this.students.create(dto.groupId);
  }

  @Post('import')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  importCsv(@UploadedFile() file?: Express.Multer.File) {
    if (!file?.buffer) {
      throw new BadRequestException('ارفع ملف CSV');
    }
    return this.students.importCsv(file.buffer);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateStudentDto) {
    return this.students.updateGroup(id, dto.groupId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.students.remove(id);
  }
}
