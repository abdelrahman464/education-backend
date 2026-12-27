import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  generateLessonCode,
  isLessonCode,
  normalizeCode,
} from '../common/codes';
import { Group, GroupDocument } from '../groups/group.schema';
import { Student, StudentDocument } from '../students/student.schema';
import { UpsertLessonDto } from './dto/upsert-lesson.dto';
import { Lesson, LessonDocument } from './lesson.schema';
import { Progress, ProgressDocument } from './progress.schema';
import { extractYoutubeId } from './youtube';

const PLACEHOLDER_YOUTUBE = 'dQw4w9WgXcQ';

@Injectable()
export class LessonsService {
  constructor(
    @InjectModel(Lesson.name) private readonly lessons: Model<LessonDocument>,
    @InjectModel(Progress.name)
    private readonly progress: Model<ProgressDocument>,
    @InjectModel(Group.name) private readonly groups: Model<GroupDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
  ) {}

  async seedPyramidLesson(): Promise<void> {
    await this.backfillLessonCodes();
    const count = await this.lessons.countDocuments();
    if (count > 0) {
      await this.lessons.updateMany(
        { youtubeUrl: { $regex: PLACEHOLDER_YOUTUBE } },
        { $set: { youtubeUrl: '' } },
      );
      return;
    }
    const groups = await this.groups.find().lean();
    await this.lessons.create({
      code: await this.uniqueLessonCode(),
      title: 'الهرم: المساحة والحجم',
      explanation:
        'الهرم الرباعي المنتظم قاعدته مربع، ورأسه يقع فوق مركز القاعدة، وأوجهه الجانبية مثلثات متطابقة.',
      formulas:
        'المساحة الجانبية = ½ × محيط القاعدة × الارتفاع الجانبي\nالمساحة الكلية = الجانبية + مساحة القاعدة\nالحجم = ⅓ × مساحة القاعدة × الارتفاع',
      examples:
        'هرم رباعي منتظم طول ضلع قاعدته ٦ سم وارتفاعه ٤ سم. حجمه = ٤٨ سم³.',
      youtubeUrl: '',
      solids: [
        {
          shapeId: 'squarePyramid',
          caption: 'هرم رباعي منتظم',
          params: { side: 6, height: 4 },
        },
      ],
      groupIds: groups.map((group) => group._id),
      order: 1,
      status: 'published',
    });
  }

  async listAdmin() {
    const lessons = await this.lessons
      .find()
      .sort({ order: 1, createdAt: 1 })
      .lean();
    const groups = await this.groups.find().lean();
    const groupMap = new Map(
      groups.map((group) => [String(group._id), group.name]),
    );
    return lessons.map((lesson) => this.toAdmin(lesson, groupMap));
  }

  async getAdmin(id: string) {
    const lesson = await this.findByMongoId(id);
    const groups = await this.groups.find().lean();
    const groupMap = new Map(
      groups.map((group) => [String(group._id), group.name]),
    );
    return this.toAdmin(lesson, groupMap);
  }

  async create(dto: UpsertLessonDto) {
    await this.validateLesson(dto);
    const order = dto.order ?? (await this.lessons.countDocuments()) + 1;
    const lesson = await this.lessons.create({
      ...this.normalize(dto),
      code: await this.uniqueLessonCode(),
      order,
    });
    return this.getAdmin(String(lesson._id));
  }

  async update(id: string, dto: UpsertLessonDto) {
    await this.validateLesson(dto);
    await this.findByMongoId(id);
    const lesson = await this.lessons.findByIdAndUpdate(
      id,
      this.normalize(dto),
      {
        returnDocument: 'after',
      },
    );
    if (!lesson) {
      throw new NotFoundException('الدرس غير موجود');
    }
    return this.getAdmin(id);
  }

  async remove(id: string) {
    const lesson = await this.findByMongoId(id);
    await this.lessons.findByIdAndDelete(lesson._id);
    await this.progress.deleteMany({ lessonId: lesson._id });
    return { ok: true };
  }

  async reorder(id: string, direction: 'up' | 'down') {
    const lesson = await this.lessons.findById(
      Types.ObjectId.isValid(id) ? id : null,
    );
    if (!lesson) {
      throw new NotFoundException('الدرس غير موجود');
    }
    const neighbor = await this.lessons
      .findOne({
        order:
          direction === 'up' ? { $lt: lesson.order } : { $gt: lesson.order },
      })
      .sort({ order: direction === 'up' ? -1 : 1 });
    if (!neighbor) {
      return this.listAdmin();
    }
    const currentOrder = lesson.order;
    lesson.order = neighbor.order;
    neighbor.order = currentOrder;
    await lesson.save();
    await neighbor.save();
    return this.listAdmin();
  }

  async listForStudent(studentId: string) {
    const student = await this.requireStudent(studentId);
    const lessons = await this.lessons
      .find({
        status: 'published',
        groupIds: student.groupId,
      })
      .sort({ order: 1 })
      .lean();
    const progressRows = await this.progress
      .find({ studentId: student._id })
      .lean();
    const progressMap = new Map(
      progressRows.map((row) => [String(row.lessonId), row]),
    );
    const items = lessons.map((lesson) => {
      const progress = progressMap.get(String(lesson._id));
      return {
        id: String(lesson._id),
        code: lesson.code,
        title: lesson.title,
        order: lesson.order,
        status: progress?.status ?? 'not_started',
        score: progress?.score ?? null,
        quizTotal: progress?.quizTotal ?? null,
      };
    });
    return {
      completed: items.filter((item) => item.status === 'quiz_done').length,
      total: items.length,
      items,
    };
  }

  async getForStudent(studentId: string, lessonKey: string) {
    const student = await this.requireStudent(studentId);
    const group = await this.groups.findById(student.groupId);
    if (!group) {
      throw new ForbiddenException('المجموعة غير موجودة');
    }
    const lesson = await this.findPublishedLesson(lessonKey);
    const assigned = lesson.groupIds.some(
      (groupId) => String(groupId) === String(student.groupId),
    );
    if (!assigned) {
      throw new ForbiddenException('هذا الدرس غير معيّن لمجموعتك');
    }

    await this.progress.findOneAndUpdate(
      { studentId: student._id, lessonId: lesson._id },
      { $setOnInsert: { status: 'in_progress' } },
      { upsert: true, returnDocument: 'after' },
    );

    const payload = {
      id: String(lesson._id),
      code: lesson.code,
      title: lesson.title,
      explanation: lesson.explanation,
      formulas: lesson.formulas,
      examples: lesson.examples,
    };

    if (group.mode === 'video') {
      return {
        ...payload,
        media: {
          type: 'video' as const,
          youtubeUrl: lesson.youtubeUrl,
          youtubeId: extractYoutubeId(lesson.youtubeUrl),
        },
      };
    }

    return {
      ...payload,
      media: {
        type: '3d' as const,
        solids: lesson.solids.map((solid) => ({
          shapeId: solid.shapeId,
          caption: solid.caption,
          params: solid.params,
        })),
      },
    };
  }

  private async validateLesson(dto: UpsertLessonDto) {
    if (dto.youtubeUrl && !extractYoutubeId(dto.youtubeUrl)) {
      throw new BadRequestException('رابط يوتيوب غير صحيح');
    }
    for (const solid of dto.solids) {
      if (solid.shapeId !== 'squarePyramid') {
        throw new BadRequestException('هذا المجسم غير متاح بعد');
      }
      const side = Number(solid.params.side);
      const height = Number(solid.params.height);
      if (
        !Number.isFinite(side) ||
        !Number.isFinite(height) ||
        side <= 0 ||
        height <= 0
      ) {
        throw new BadRequestException('أبعاد الهرم غير صحيحة');
      }
    }
    const uniqueGroupIds = [...new Set(dto.groupIds)];
    if (uniqueGroupIds.length) {
      const found = await this.groups.countDocuments({
        _id: { $in: uniqueGroupIds },
      });
      if (found !== uniqueGroupIds.length) {
        throw new BadRequestException('إحدى المجموعات غير موجودة');
      }
    }
    if ((dto.status ?? 'draft') === 'published') {
      if (!dto.youtubeUrl || !extractYoutubeId(dto.youtubeUrl)) {
        throw new BadRequestException('أضف رابط يوتيوب قبل نشر الدرس');
      }
      if (!dto.solids.length) {
        throw new BadRequestException(
          'أضف مجسماً واحداً على الأقل قبل نشر الدرس',
        );
      }
    }
  }

  private normalize(dto: UpsertLessonDto) {
    return {
      title: dto.title.trim(),
      explanation: dto.explanation.trim(),
      formulas: dto.formulas.trim(),
      examples: dto.examples?.trim() ?? '',
      youtubeUrl: dto.youtubeUrl?.trim() ?? '',
      solids: dto.solids.map((solid) => ({
        shapeId: solid.shapeId,
        caption: solid.caption.trim(),
        params: {
          side: Number(solid.params.side),
          height: Number(solid.params.height),
        },
      })),
      groupIds: [...new Set(dto.groupIds)].map((id) => new Types.ObjectId(id)),
      status: dto.status ?? 'draft',
      ...(dto.order ? { order: dto.order } : {}),
    };
  }

  private async requireStudent(studentId: string) {
    const student = await this.students.findById(studentId);
    if (!student) {
      throw new ForbiddenException('يلزم تسجيل الدخول');
    }
    return student;
  }

  private async findByMongoId(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('الدرس غير موجود');
    }
    const lesson = await this.lessons.findById(id).lean();
    if (!lesson) {
      throw new NotFoundException('الدرس غير موجود');
    }
    return lesson;
  }

  private async findPublishedLesson(lessonKey: string) {
    const key = lessonKey.trim();
    const lesson = isLessonCode(key)
      ? await this.lessons.findOne({ code: normalizeCode(key) })
      : Types.ObjectId.isValid(key)
        ? await this.lessons.findById(key)
        : null;
    if (!lesson || lesson.status !== 'published') {
      throw new NotFoundException('الدرس غير موجود');
    }
    return lesson;
  }

  private async uniqueLessonCode(): Promise<string> {
    for (let i = 0; i < 20; i += 1) {
      const code = generateLessonCode();
      const exists = await this.lessons.exists({ code });
      if (!exists) {
        return code;
      }
    }
    throw new Error('تعذر توليد كود درس فريد');
  }

  private async backfillLessonCodes() {
    const missing = await this.lessons.find({
      $or: [{ code: { $exists: false } }, { code: '' }, { code: null }],
    });
    for (const lesson of missing) {
      lesson.code = await this.uniqueLessonCode();
      await lesson.save();
    }
  }

  private toAdmin(
    lesson: {
      _id: Types.ObjectId;
      code?: string;
      title: string;
      explanation: string;
      formulas: string;
      examples: string;
      youtubeUrl: string;
      solids: Lesson['solids'];
      groupIds: Types.ObjectId[];
      order: number;
      status: Lesson['status'];
    },
    groupMap: Map<string, string>,
  ) {
    return {
      id: String(lesson._id),
      code: lesson.code ?? '',
      title: lesson.title,
      explanation: lesson.explanation,
      formulas: lesson.formulas,
      examples: lesson.examples,
      youtubeUrl: lesson.youtubeUrl,
      solids: lesson.solids,
      groupIds: lesson.groupIds.map((id) => String(id)),
      groupNames: lesson.groupIds.map((id) => groupMap.get(String(id)) ?? ''),
      order: lesson.order,
      status: lesson.status,
    };
  }
}
