import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { existsSync } from 'fs';
import { join } from 'path';
import { Model } from 'mongoose';
import type { RequestUser } from '../common/auth.types';
import { Group, GroupDocument } from '../groups/group.schema';
import { Lesson, LessonDocument } from '../lessons/lesson.schema';
import { Question, QuestionDocument } from '../quiz/question.schema';
import { Student, StudentDocument } from '../students/student.schema';

const SAFE_NAME = /^[A-Za-z0-9._-]+$/;

@Injectable()
export class FilesService {
  constructor(
    @InjectModel(Question.name)
    private readonly questions: Model<QuestionDocument>,
    @InjectModel(Lesson.name) private readonly lessons: Model<LessonDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
    @InjectModel(Group.name) private readonly groups: Model<GroupDocument>,
  ) {}

  uploadsDir() {
    return join(process.cwd(), 'uploads');
  }

  resolve(filename: string) {
    if (!SAFE_NAME.test(filename)) {
      throw new NotFoundException('الملف غير موجود');
    }
    const path = join(this.uploadsDir(), filename);
    if (!existsSync(path)) {
      throw new NotFoundException('الملف غير موجود');
    }
    return path;
  }

  async assertAccess(user: RequestUser, filename: string) {
    this.resolve(filename);
    if (user.role === 'admin') {
      return;
    }
    const student = await this.students.findById(user.sub);
    if (!student) {
      throw new ForbiddenException('يلزم تسجيل الدخول');
    }
    const lessons = await this.lessons
      .find({ status: 'published', groupIds: student.groupId })
      .lean();
    const lessonIds = lessons.map((lesson) => lesson._id);
    const setIds = lessons.flatMap((lesson) => lesson.setIds ?? []);
    const question = await this.questions.exists({
      $and: [
        {
          $or: [{ lessonId: { $in: lessonIds } }, { setId: { $in: setIds } }],
        },
        {
          $or: [
            { imagePath: filename },
            { 'promptAttachment.imagePath': filename },
            { 'promptAttachment.snapshotPath': filename },
            { 'optionAttachments.imagePath': filename },
            { 'optionAttachments.snapshotPath': filename },
          ],
        },
      ],
    });
    if (question) {
      return;
    }
    const group = await this.groups.findById(student.groupId);
    if (group?.mode === '3d') {
      const hasGlb = lessons.some((lesson) =>
        lesson.solids.some((solid) => solid.glbPath === filename),
      );
      if (hasGlb) {
        return;
      }
    }
    throw new ForbiddenException('غير مصرح بعرض هذا الملف');
  }
}
