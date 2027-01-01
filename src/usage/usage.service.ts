import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as QRCode from 'qrcode';
import { normalizeCode } from '../common/codes';
import { Group, GroupDocument } from '../groups/group.schema';
import { Lesson, LessonDocument } from '../lessons/lesson.schema';
import { Progress, ProgressDocument } from '../lessons/progress.schema';
import { Attempt, AttemptDocument } from '../quiz/attempt.schema';
import { Student, StudentDocument } from '../students/student.schema';
import { addedDurationSec } from './usage-duration';
import { Usage, UsageDocument } from './usage.schema';

const SAME_OPEN_MS = 5 * 60 * 1000;

type LessonLean = {
  _id: Types.ObjectId;
  title: string;
  groupIds: Types.ObjectId[];
  status: string;
  order: number;
};

@Injectable()
export class UsageService {
  constructor(
    @InjectModel(Usage.name) private readonly usage: Model<UsageDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
    @InjectModel(Lesson.name) private readonly lessons: Model<LessonDocument>,
    @InjectModel(Group.name) private readonly groups: Model<GroupDocument>,
    @InjectModel(Progress.name)
    private readonly progress: Model<ProgressDocument>,
    @InjectModel(Attempt.name)
    private readonly attempts: Model<AttemptDocument>,
  ) {}

  async recordOpen(studentId: string, lessonId: string, error = '') {
    const now = new Date();
    const last = await this.usage
      .findOne({
        studentId: new Types.ObjectId(studentId),
        lessonId: new Types.ObjectId(lessonId),
      })
      .sort({ openedAt: -1 });
    if (last && now.getTime() - last.openedAt.getTime() < SAME_OPEN_MS) {
      last.lastSeenAt = now;
      if (error) {
        last.error = error;
      }
      await last.save();
      return { id: String(last._id), reused: true };
    }
    const created = await this.usage.create({
      studentId: new Types.ObjectId(studentId),
      lessonId: new Types.ObjectId(lessonId),
      openedAt: now,
      lastSeenAt: now,
      durationSec: 0,
      error,
    });
    return { id: String(created._id), reused: false };
  }

  async heartbeat(
    studentId: string,
    id: string,
    completed = false,
    resume = false,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('سجل الاستخدام غير موجود');
    }
    const row = await this.usage.findOne({
      _id: new Types.ObjectId(id),
      studentId: new Types.ObjectId(studentId),
    });
    if (!row) {
      throw new NotFoundException('سجل الاستخدام غير موجود');
    }
    const now = new Date();
    if (!resume) {
      const lastSeen = row.lastSeenAt ?? row.openedAt;
      row.durationSec += addedDurationSec(lastSeen, now);
    }
    row.lastSeenAt = now;
    if (completed) {
      row.completed = true;
    }
    await row.save();
    return { ok: true, durationSec: row.durationSec };
  }

  async list(filter: {
    studentId?: string;
    lessonId?: string;
    groupId?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) {
    const match: Record<string, unknown> = {};
    if (filter.lessonId) {
      match.lessonId = new Types.ObjectId(filter.lessonId);
    }
    const studentFilter: Record<string, unknown> = {};
    if (filter.groupId) {
      studentFilter.groupId = new Types.ObjectId(filter.groupId);
    }
    if (filter.q?.trim()) {
      studentFilter.code = { $regex: normalizeCode(filter.q), $options: 'i' };
    }
    let matchedIds: Types.ObjectId[] | null = null;
    if (filter.groupId || filter.q?.trim()) {
      const matched = await this.students.find(studentFilter).lean();
      matchedIds = matched.map((student) => student._id);
      match.studentId = { $in: matchedIds };
    }
    if (filter.studentId) {
      const selectedId = new Types.ObjectId(filter.studentId);
      const selectedAllowed =
        !matchedIds ||
        matchedIds.some((id) => String(id) === String(selectedId));
      match.studentId = selectedAllowed ? selectedId : { $in: [] };
    }

    const page = Math.max(filter.page ?? 1, 1);
    const limit = filter.limit ?? 20;
    const grouped = await this.usage.aggregate<{
      _id: { studentId: Types.ObjectId; lessonId: Types.ObjectId };
      openCount: number;
      durationSec: number;
      firstOpenedAt: Date;
      lastOpenedAt: Date;
    }>([
      { $match: match },
      {
        $group: {
          _id: { studentId: '$studentId', lessonId: '$lessonId' },
          openCount: { $sum: 1 },
          durationSec: { $sum: '$durationSec' },
          firstOpenedAt: { $min: '$openedAt' },
          lastOpenedAt: { $max: '$openedAt' },
        },
      },
      { $sort: { lastOpenedAt: -1 } },
    ]);
    const total = grouped.length;
    const rows = grouped.slice((page - 1) * limit, page * limit);
    const students = await this.students.find().lean();
    const lessons = await this.lessons.find().lean();
    const studentMap = new Map(
      students.map((item) => [String(item._id), item]),
    );
    const lessonMap = new Map(
      lessons.map((item) => [String(item._id), item.title]),
    );
    return {
      page,
      limit,
      total,
      items: rows.map((row) => ({
        id: `${String(row._id.studentId)}:${String(row._id.lessonId)}`,
        studentId: String(row._id.studentId),
        studentCode: studentMap.get(String(row._id.studentId))?.code ?? '',
        lessonId: String(row._id.lessonId),
        lessonTitle: lessonMap.get(String(row._id.lessonId)) ?? '',
        openCount: row.openCount,
        openedAt: row.lastOpenedAt,
        firstOpenedAt: row.firstOpenedAt,
        lastOpenedAt: row.lastOpenedAt,
        durationSec: row.durationSec,
      })),
    };
  }

  async studentSummary(studentId: string) {
    return this.buildProfile(studentId, true);
  }

  async ownProfile(studentId: string) {
    return this.buildProfile(studentId, false);
  }

  private async buildProfile(studentId: string, forAdmin: boolean) {
    if (!Types.ObjectId.isValid(studentId)) {
      throw new NotFoundException('الطالب غير موجود');
    }
    const student = await this.students.findById(studentId).lean();
    if (!student) {
      throw new NotFoundException('الطالب غير موجود');
    }
    const group = await this.groups.findById(student.groupId).lean();
    if (!group) {
      throw new NotFoundException('المجموعة غير موجودة');
    }

    const assignedLessons = (await this.lessons
      .find({
        status: 'published',
        groupIds: student.groupId,
      })
      .sort({ order: 1 })
      .lean()) as LessonLean[];
    const [progressRows, attempts, opens] = await Promise.all([
      this.progress.find({ studentId: student._id }).lean(),
      this.attempts.find({ studentId: student._id }).lean(),
      this.usage.find({ studentId: student._id }).sort({ openedAt: -1 }).lean(),
    ]);
    const progressMap = new Map(
      progressRows.map((row) => [String(row.lessonId), row]),
    );
    const attemptMap = new Map(
      attempts.map((row) => [String(row.lessonId), row]),
    );
    const lessonTitle = new Map(
      assignedLessons.map((lesson) => [String(lesson._id), lesson.title]),
    );
    const allLessons = await this.lessons.find().lean();
    for (const lesson of allLessons) {
      lessonTitle.set(String(lesson._id), lesson.title);
    }

    const usageByLesson = new Map<
      string,
      { openCount: number; durationSec: number; lastOpenedAt: Date | null }
    >();
    for (const row of opens) {
      const key = String(row.lessonId);
      const current = usageByLesson.get(key) ?? {
        openCount: 0,
        durationSec: 0,
        lastOpenedAt: null,
      };
      current.openCount += 1;
      current.durationSec += row.durationSec;
      if (!current.lastOpenedAt || row.openedAt > current.lastOpenedAt) {
        current.lastOpenedAt = row.openedAt;
      }
      usageByLesson.set(key, current);
    }

    const lessons = assignedLessons.map((lesson) => {
      const key = String(lesson._id);
      const progress = progressMap.get(key);
      const attempt = attemptMap.get(key);
      const usage = usageByLesson.get(key);
      return {
        lessonId: key,
        lessonTitle: lesson.title,
        status: progress?.status ?? 'not_started',
        score: attempt?.score ?? progress?.score ?? null,
        quizTotal: attempt?.total ?? progress?.quizTotal ?? null,
        attemptCount: attempt?.attemptNumber || (attempt ? 1 : 0),
        openCount: usage?.openCount ?? 0,
        durationSec: usage?.durationSec ?? 0,
        lastOpenedAt: usage?.lastOpenedAt ?? null,
      };
    });

    const createdAt =
      'createdAt' in student && student.createdAt ? student.createdAt : null;
    const profile = {
      id: String(student._id),
      code: student.code,
      groupCode: group.code,
      createdAt,
      lastLoginAt: student.lastLoginAt ?? null,
      qr: await QRCode.toDataURL(student.code, { width: 512, margin: 2 }),
      totals: {
        openCount: opens.length,
        durationSec: opens.reduce((sum, row) => sum + row.durationSec, 0),
        completedLessons: lessons.filter((item) => item.status === 'quiz_done')
          .length,
        totalLessons: lessons.length,
      },
      lessons,
      opens: opens.map((row) => ({
        id: String(row._id),
        lessonTitle: lessonTitle.get(String(row.lessonId)) ?? '',
        openedAt: row.openedAt,
        durationSec: row.durationSec,
        completed: row.completed,
        error: row.error,
      })),
    };

    if (!forAdmin) {
      return profile;
    }

    return {
      ...profile,
      groupId: String(group._id),
      groupName: group.name,
      mode: group.mode,
      capacity: group.capacity,
    };
  }
}
