import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { RequestUser } from '../common/auth.types';
import { CurrentUser, Roles } from '../common/decorators';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { HeartbeatDto } from './dto/heartbeat.dto';
import { UsageService } from './usage.service';

@ApiTags('usage')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class UsageController {
  constructor(private readonly usage: UsageService) {}

  @Roles('student')
  @Get('student/profile')
  ownProfile(@CurrentUser() user: RequestUser) {
    return this.usage.ownProfile(user.sub);
  }

  @Roles('student')
  @Post('student/lessons/:id/open')
  open(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() body: { error?: string },
  ) {
    return this.usage.recordOpen(user.sub, id, body?.error ?? '');
  }

  @Roles('student')
  @Post('student/usage/:id/heartbeat')
  heartbeat(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() body: HeartbeatDto,
  ) {
    return this.usage.heartbeat(
      user.sub,
      id,
      Boolean(body.completed),
      Boolean(body.resume),
    );
  }

  @Roles('admin')
  @Get('admin/usage')
  list(
    @Query('studentId') studentId?: string,
    @Query('lessonId') lessonId?: string,
    @Query('groupId') groupId?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.usage.list({
      studentId,
      lessonId,
      groupId,
      q,
      page: Number(page) || 1,
      limit: Number(limit) || 20,
    });
  }

  @Roles('admin')
  @Get('admin/students/:id/usage')
  studentUsage(@Param('id') id: string) {
    return this.usage.studentSummary(id);
  }
}
