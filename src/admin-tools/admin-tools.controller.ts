import { Controller, Get, Header, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../common/decorators';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { AdminToolsService } from './admin-tools.service';

@ApiTags('admin-tools')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Roles('admin')
@Controller('admin')
export class AdminToolsController {
  constructor(private readonly tools: AdminToolsService) {}

  @Get('qr')
  qr() {
    return this.tools.qrPayload();
  }

  @Get('export/results.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async resultsCsv(@Res() res: Response) {
    res.send(await this.tools.resultsCsv());
  }

  @Get('export/results.xlsx')
  async resultsXlsx(@Res() res: Response) {
    const buffer = await this.tools.resultsXlsx();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="results.xlsx"');
    res.send(buffer);
  }

  @Get('export/usage.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async usageCsv(@Res() res: Response) {
    res.send(await this.tools.usageCsv());
  }
}
