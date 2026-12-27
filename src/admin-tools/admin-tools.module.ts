import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { Group, GroupSchema } from '../groups/group.schema';
import { Lesson, LessonSchema } from '../lessons/lesson.schema';
import { Attempt, AttemptSchema } from '../quiz/attempt.schema';
import { Student, StudentSchema } from '../students/student.schema';
import { Usage, UsageSchema } from '../usage/usage.schema';
import { AdminToolsController } from './admin-tools.controller';
import { AdminToolsService } from './admin-tools.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Group.name, schema: GroupSchema },
      { name: Student.name, schema: StudentSchema },
      { name: Lesson.name, schema: LessonSchema },
      { name: Attempt.name, schema: AttemptSchema },
      { name: Usage.name, schema: UsageSchema },
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  controllers: [AdminToolsController],
  providers: [AdminToolsService],
})
export class AdminToolsModule {}
