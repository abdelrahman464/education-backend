import {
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
import { diskStorage } from 'multer';
import { extname } from 'path';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { RequestUser } from '../common/auth.types';
import { CurrentUser, Roles } from '../common/decorators';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import {
  CopyLessonQuestionsDto,
  ReorderQuestionsDto,
  SaveQuestionsAsSetDto,
} from './dto/attachment.dto';
import { LinkSetsDto } from './dto/link-sets.dto';
import { SubmitQuizDto } from './dto/submit-quiz.dto';
import { UpsertQuestionDto } from './dto/upsert-question.dto';
import { UpsertSetDto } from './dto/upsert-set.dto';
import { QuizService } from './quiz.service';

@ApiTags('quiz')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class QuizController {
  constructor(private readonly quiz: QuizService) {}

  @Roles('admin')
  @Get('admin/question-sets')
  listSets() {
    return this.quiz.listSets();
  }

  @Roles('admin')
  @Post('admin/question-sets')
  createSet(@Body() dto: UpsertSetDto) {
    return this.quiz.createSet(dto.name);
  }

  @Roles('admin')
  @Post('admin/question-sets/from-questions')
  saveAsSet(@Body() dto: SaveQuestionsAsSetDto) {
    return this.quiz.saveQuestionsAsSet(dto.name, dto.questionIds);
  }

  @Roles('admin')
  @Get('admin/question-sets/:id/lessons')
  setLessons(@Param('id') id: string) {
    return this.quiz.setLessons(id);
  }

  @Roles('admin')
  @Post('admin/question-sets/:id/copy')
  copySet(@Param('id') id: string) {
    return this.quiz.copySet(id);
  }

  @Roles('admin')
  @Post('admin/lessons/:id/copy-questions')
  copyLessonQuestions(
    @Param('id') id: string,
    @Body() dto: CopyLessonQuestionsDto,
  ) {
    return this.quiz.copyLessonQuestions(id, dto);
  }

  @Roles('admin')
  @Patch('admin/questions/reorder')
  reorderQuestions(@Body() dto: ReorderQuestionsDto) {
    return this.quiz.reorderQuestions(dto.ids);
  }

  @Roles('admin')
  @Post('admin/questions/image')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (_req, file, cb) => {
          cb(null, `${Date.now()}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  uploadImage(@UploadedFile() file?: Express.Multer.File) {
    return { imagePath: file?.filename ?? '' };
  }

  @Roles('admin')
  @Patch('admin/question-sets/:id')
  renameSet(@Param('id') id: string, @Body() dto: UpsertSetDto) {
    return this.quiz.renameSet(id, dto.name);
  }

  @Roles('admin')
  @Delete('admin/question-sets/:id')
  removeSet(@Param('id') id: string) {
    return this.quiz.removeSet(id);
  }

  @Roles('admin')
  @Get('admin/questions')
  listQuestions(
    @Query('lessonId') lessonId?: string,
    @Query('setId') setId?: string,
  ) {
    return this.quiz.listQuestions({ lessonId, setId });
  }

  @Roles('admin')
  @Post('admin/questions')
  createQuestion(@Body() dto: UpsertQuestionDto) {
    return this.quiz.createQuestion(dto);
  }

  @Roles('admin')
  @Patch('admin/questions/:id')
  updateQuestion(@Param('id') id: string, @Body() dto: UpsertQuestionDto) {
    return this.quiz.updateQuestion(id, dto);
  }

  @Roles('admin')
  @Delete('admin/questions/:id')
  removeQuestion(@Param('id') id: string) {
    return this.quiz.removeQuestion(id);
  }

  @Roles('admin')
  @Patch('admin/lessons/:id/sets')
  linkSets(@Param('id') id: string, @Body() dto: LinkSetsDto) {
    return this.quiz.linkSets(id, dto.setIds);
  }

  @Roles('admin')
  @Get('admin/results')
  results(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('q') q?: string,
    @Query('groupId') groupId?: string,
    @Query('lessonId') lessonId?: string,
  ) {
    return this.quiz.listResults(
      Number(page) || 1,
      Number(limit) || 20,
      q,
      groupId,
      lessonId,
    );
  }

  @Roles('admin')
  @Get('admin/results/analysis')
  analysis(
    @Query('groupId') groupId?: string,
    @Query('lessonId') lessonId?: string,
  ) {
    return this.quiz.questionAnalysis(groupId, lessonId);
  }

  @Roles('admin')
  @Post('admin/results/reset')
  reset(@Body() body: { studentId: string; lessonId: string }) {
    return this.quiz.resetAttempt(body.studentId, body.lessonId);
  }

  @Roles('student')
  @Get('student/lessons/:id/quiz')
  getQuiz(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.quiz.getStudentQuiz(user.sub, id);
  }

  @Roles('student')
  @Post('student/lessons/:id/quiz')
  submitQuiz(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: SubmitQuizDto,
  ) {
    return this.quiz.submitStudentQuiz(user.sub, id, dto.answers);
  }
}
