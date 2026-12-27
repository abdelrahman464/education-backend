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
import { UsageService } from './usage.service';

@ApiTags('usage')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class UsageController {
  constructor(private readonly usage: UsageService) {}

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
    @Param('id') id: string,
    @Body() body: { durationSec: number; completed?: boolean },
  ) {
    return this.usage.heartbeat(
      id,
      body.durationSec ?? 0,
      Boolean(body.completed),
    );
  }

  @Roles('admin')
  @Get('admin/usage')
  list(
    @Query('studentId') studentId?: string,
    @Query('lessonId') lessonId?: string,
  ) {
    return this.usage.list({ studentId, lessonId });
  }
}
