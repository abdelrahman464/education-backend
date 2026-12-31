import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { Group, GroupSchema } from '../groups/group.schema';
import { Lesson, LessonSchema } from '../lessons/lesson.schema';
import { Progress, ProgressSchema } from '../lessons/progress.schema';
import { Attempt, AttemptSchema } from '../quiz/attempt.schema';
import { Student, StudentSchema } from '../students/student.schema';
import { UsageController } from './usage.controller';
import { Usage, UsageSchema } from './usage.schema';
import { UsageService } from './usage.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Usage.name, schema: UsageSchema },
      { name: Student.name, schema: StudentSchema },
      { name: Lesson.name, schema: LessonSchema },
      { name: Group.name, schema: GroupSchema },
      { name: Progress.name, schema: ProgressSchema },
      { name: Attempt.name, schema: AttemptSchema },
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  controllers: [UsageController],
  providers: [UsageService],
  exports: [UsageService],
})
export class UsageModule {}
