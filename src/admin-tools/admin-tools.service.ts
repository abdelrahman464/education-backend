import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Workbook } from 'exceljs';
import { Model } from 'mongoose';
import * as QRCode from 'qrcode';
import { Group, GroupDocument } from '../groups/group.schema';
import { Lesson, LessonDocument } from '../lessons/lesson.schema';
import { Attempt, AttemptDocument } from '../quiz/attempt.schema';
import { Student, StudentDocument } from '../students/student.schema';
import { Usage, UsageDocument } from '../usage/usage.schema';

@Injectable()
export class AdminToolsService {
  constructor(
    private readonly config: ConfigService,
    @InjectModel(Group.name) private readonly groups: Model<GroupDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
    @InjectModel(Lesson.name) private readonly lessons: Model<LessonDocument>,
    @InjectModel(Attempt.name)
    private readonly attempts: Model<AttemptDocument>,
    @InjectModel(Usage.name) private readonly usage: Model<UsageDocument>,
  ) {}

  async qrPayload() {
    const origin = (
      this.config.get<string>('PUBLIC_ORIGIN') ?? 'http://localhost:5173'
    ).replace(/\/$/, '');
    const groups = await this.groups.find().lean();
    const students = await this.students.find().lean();
    const lessons = await this.lessons.find().lean();
    const groupMap = new Map(groups.map((group) => [String(group._id), group]));
    return {
      groups: await Promise.all(
        groups.map(async (group) => ({
          id: String(group._id),
          name: group.name,
          code: group.code,
          url: `${origin}/g/${group.code}`,
          qr: await QRCode.toDataURL(`${origin}/g/${group.code}`),
        })),
      ),
      students: await Promise.all(
        students.map(async (student) => ({
          id: String(student._id),
          code: student.code,
          groupCode: groupMap.get(String(student.groupId))?.code ?? '',
          qr: await QRCode.toDataURL(student.code, { width: 512, margin: 2 }),
        })),
      ),
      lessons: await Promise.all(
        lessons.map(async (lesson) => ({
          id: String(lesson._id),
          title: lesson.title,
          code: lesson.code,
          url: `${origin}/l/${lesson.code}`,
          qr: await QRCode.toDataURL(`${origin}/l/${lesson.code}`),
        })),
      ),
    };
  }

  async resultsCsv() {
    const rows = await this.resultRows();
    const header = 'studentCode,lessonTitle,score,total,attemptCount';
    return [
      header,
      ...rows.map(
        (row) =>
          `${row.studentCode},${row.lessonTitle},${row.score},${row.total},${row.attemptCount}`,
      ),
    ].join('\n');
  }

  async resultsXlsx() {
    const workbook = new Workbook();
    const sheet = workbook.addWorksheet('results');
    sheet.columns = [
      { header: 'studentCode', key: 'studentCode' },
      { header: 'lessonTitle', key: 'lessonTitle' },
      { header: 'score', key: 'score' },
      { header: 'total', key: 'total' },
      { header: 'attemptCount', key: 'attemptCount' },
    ];
    sheet.addRows(await this.resultRows());
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async usageCsv() {
    const rows = await this.usage.find().sort({ openedAt: -1 }).lean();
    const students = await this.students.find().lean();
    const lessons = await this.lessons.find().lean();
    const studentMap = new Map(
      students.map((item) => [String(item._id), item.code]),
    );
    const lessonMap = new Map(
      lessons.map((item) => [String(item._id), item.title]),
    );
    const counts = new Map<string, number>();
    for (const row of rows) {
      const key = `${String(row.studentId)}:${String(row.lessonId)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const header =
      'studentCode,lessonTitle,openedAt,durationSec,completed,error,openCount';
    return [
      header,
      ...rows.map((row) => {
        const key = `${String(row.studentId)}:${String(row.lessonId)}`;
        return `${studentMap.get(String(row.studentId)) ?? ''},${lessonMap.get(String(row.lessonId)) ?? ''},${row.openedAt.toISOString()},${row.durationSec},${row.completed},${row.error},${counts.get(key) ?? 1}`;
      }),
    ].join('\n');
  }

  private async resultRows() {
    const attempts = await this.attempts.find().lean();
    const students = await this.students.find().lean();
    const lessons = await this.lessons.find().lean();
    const studentMap = new Map(
      students.map((item) => [String(item._id), item.code]),
    );
    const lessonMap = new Map(
      lessons.map((item) => [String(item._id), item.title]),
    );
    return attempts.map((attempt) => ({
      studentCode: studentMap.get(String(attempt.studentId)) ?? '',
      lessonTitle: lessonMap.get(String(attempt.lessonId)) ?? '',
      score: attempt.score,
      total: attempt.total,
      attemptCount: attempt.attemptNumber || 1,
    }));
  }
}
