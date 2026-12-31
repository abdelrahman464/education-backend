import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { randomBytes } from 'crypto';
import type { Response } from 'express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import type { RequestUser } from '../common/auth.types';
import { CurrentUser, Roles } from '../common/decorators';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { FilesService } from './files.service';

const ALLOWED = new Set(['.jpg', '.jpeg', '.png', '.webp', '.glb']);

@ApiTags('files')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Roles('admin')
  @Post('admin/files')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 8 * 1024 * 1024 },
      storage: diskStorage({
        destination: './uploads',
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase();
          cb(null, `${Date.now()}-${randomBytes(6).toString('hex')}${ext}`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        const ext = extname(file.originalname).toLowerCase();
        if (!ALLOWED.has(ext)) {
          cb(new BadRequestException('نوع الملف غير مدعوم'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('اختر ملفاً');
    }
    return { path: file.filename };
  }

  @Get('files/:name')
  async download(
    @CurrentUser() user: RequestUser,
    @Param('name') name: string,
    @Res() res: Response,
  ) {
    await this.files.assertAccess(user, name);
    return res.sendFile(this.files.resolve(name));
  }
}
