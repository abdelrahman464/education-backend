import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import { Model } from 'mongoose';
import { Admin, AdminDocument } from '../admin/admin.schema';
import { GroupsService } from '../groups/groups.service';
import { LessonsService } from '../lessons/lessons.service';
import { QuizService } from '../quiz/quiz.service';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectModel(Admin.name) private readonly admins: Model<AdminDocument>,
    private readonly groups: GroupsService,
    private readonly lessons: LessonsService,
    private readonly quiz: QuizService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedAdmin();
    await this.groups.seedIfEmpty();
    await this.lessons.seedStudyLessons();
    await this.quiz.seedStudyQuizzes();
  }

  private async seedAdmin(): Promise<void> {
    const count = await this.admins.countDocuments();
    if (count > 0) {
      return;
    }
    const email = this.config.getOrThrow<string>('ADMIN_EMAIL').toLowerCase();
    const password = this.config.getOrThrow<string>('ADMIN_PASSWORD');
    await this.admins.create({
      email,
      passwordHash: await argon2.hash(password),
    });
    this.logger.log(`Seeded admin ${email}`);
  }
}
