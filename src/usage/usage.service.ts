import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Lesson, LessonDocument } from '../lessons/lesson.schema';
import { Student, StudentDocument } from '../students/student.schema';
import { Usage, UsageDocument } from './usage.schema';

const SAME_OPEN_MS = 5 * 60 * 1000;

@Injectable()
export class UsageService {
  constructor(
    @InjectModel(Usage.name) private readonly usage: Model<UsageDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
    @InjectModel(Lesson.name) private readonly lessons: Model<LessonDocument>,
  ) {}

  async recordOpen(studentId: string, lessonId: string, error = '') {
    const last = await this.usage
      .findOne({
        studentId: new Types.ObjectId(studentId),
        lessonId: new Types.ObjectId(lessonId),
      })
      .sort({ openedAt: -1 });
    if (last && Date.now() - last.openedAt.getTime() < SAME_OPEN_MS) {
      if (error) {
        last.error = error;
        await last.save();
      }
      return { id: String(last._id), reused: true };
    }
    const created = await this.usage.create({
      studentId: new Types.ObjectId(studentId),
      lessonId: new Types.ObjectId(lessonId),
      openedAt: new Date(),
      error,
    });
    return { id: String(created._id), reused: false };
  }

  async heartbeat(id: string, durationSec: number, completed = false) {
    await this.usage.findByIdAndUpdate(id, {
      durationSec,
      completed,
    });
    return { ok: true };
  }

  async list(filter: { studentId?: string; lessonId?: string }) {
    const query: Record<string, unknown> = {};
    if (filter.studentId) {
      query.studentId = new Types.ObjectId(filter.studentId);
    }
    if (filter.lessonId) {
      query.lessonId = new Types.ObjectId(filter.lessonId);
    }
    const rows = await this.usage
      .find(query)
      .sort({ openedAt: -1 })
      .limit(500)
      .lean();
    const students = await this.students.find().lean();
    const lessons = await this.lessons.find().lean();
    const studentMap = new Map(
      students.map((item) => [String(item._id), item.code]),
    );
    const lessonMap = new Map(
      lessons.map((item) => [String(item._id), item.title]),
    );
    return rows.map((row) => ({
      id: String(row._id),
      studentCode: studentMap.get(String(row.studentId)) ?? '',
      lessonTitle: lessonMap.get(String(row.lessonId)) ?? '',
      openedAt: row.openedAt,
      durationSec: row.durationSec,
      completed: row.completed,
      error: row.error,
    }));
  }
}
