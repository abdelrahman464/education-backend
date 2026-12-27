import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { RequestUser } from '../common/auth.types';
import { CurrentUser, Roles } from '../common/decorators';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { ReorderLessonDto } from './dto/reorder-lesson.dto';
import { UpsertLessonDto } from './dto/upsert-lesson.dto';
import { LessonsService } from './lessons.service';

@ApiTags('lessons')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class LessonsController {
  constructor(private readonly lessons: LessonsService) {}

  @Roles('admin')
  @Get('admin/lessons')
  listAdmin() {
    return this.lessons.listAdmin();
  }

  @Roles('admin')
  @Get('admin/lessons/:id')
  getAdmin(@Param('id') id: string) {
    return this.lessons.getAdmin(id);
  }

  @Roles('admin')
  @Post('admin/lessons')
  create(@Body() dto: UpsertLessonDto) {
    return this.lessons.create(dto);
  }

  @Roles('admin')
  @Patch('admin/lessons/:id')
  update(@Param('id') id: string, @Body() dto: UpsertLessonDto) {
    return this.lessons.update(id, dto);
  }

  @Roles('admin')
  @Patch('admin/lessons/:id/reorder')
  reorder(@Param('id') id: string, @Body() dto: ReorderLessonDto) {
    return this.lessons.reorder(id, dto.direction);
  }

  @Roles('admin')
  @Delete('admin/lessons/:id')
  remove(@Param('id') id: string) {
    return this.lessons.remove(id);
  }

  @Roles('student')
  @Get('student/lessons')
  listStudent(@CurrentUser() user: RequestUser) {
    return this.lessons.listForStudent(user.sub);
  }

  @Roles('student')
  @Get('student/lessons/:id')
  getStudent(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.lessons.getForStudent(user.sub, id);
  }
}
