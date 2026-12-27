import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { UpdateGroupDto } from './dto/update-group.dto';
import { GroupsService } from './groups.service';

@ApiTags('groups')
@Controller()
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get('public/groups/:code')
  getPublic(@Param('code') code: string) {
    return this.groups.getPublicByCode(code.trim().toUpperCase());
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Roles('admin')
  @Get('admin/groups')
  list() {
    return this.groups.listForAdmin();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Roles('admin')
  @Patch('admin/groups/:id')
  rename(@Param('id') id: string, @Body() dto: UpdateGroupDto) {
    return this.groups.rename(id, dto.name);
  }
}
