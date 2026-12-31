import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { Group, GroupSchema } from '../groups/group.schema';
import { Lesson, LessonSchema } from '../lessons/lesson.schema';
import { Progress, ProgressSchema } from '../lessons/progress.schema';
import { Student, StudentSchema } from '../students/student.schema';
import { AttemptHistory, AttemptHistorySchema } from './attempt-history.schema';
import { Attempt, AttemptSchema } from './attempt.schema';
import { QuestionSet, QuestionSetSchema } from './question-set.schema';
import { Question, QuestionSchema } from './question.schema';
import { QuizController } from './quiz.controller';
import { QuizService } from './quiz.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Question.name, schema: QuestionSchema },
      { name: QuestionSet.name, schema: QuestionSetSchema },
      { name: Attempt.name, schema: AttemptSchema },
      { name: AttemptHistory.name, schema: AttemptHistorySchema },
      { name: Lesson.name, schema: LessonSchema },
      { name: Progress.name, schema: ProgressSchema },
      { name: Student.name, schema: StudentSchema },
      { name: Group.name, schema: GroupSchema },
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  controllers: [QuizController],
  providers: [QuizService],
  exports: [QuizService],
})
export class QuizModule {}
