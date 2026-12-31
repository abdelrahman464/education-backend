import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { normalizeCode } from '../common/codes';
import { Group, GroupDocument } from '../groups/group.schema';
import { Lesson, LessonDocument } from '../lessons/lesson.schema';
import { isShapeId, normalizeParams } from '../lessons/shapes';
import { Progress, ProgressDocument } from '../lessons/progress.schema';
import { STUDY_LESSONS } from '../seed/study-content';
import {
  attachmentFromMedia,
  copyStudyQuizAssets,
  STUDY_MEDIA,
} from '../seed/study-media';
import { Student, StudentDocument } from '../students/student.schema';
import {
  emptyAttachment,
  normalizeAttachment,
  type QuestionAttachment,
} from './attachment';
import {
  AttemptHistory,
  AttemptHistoryDocument,
} from './attempt-history.schema';
import { Attempt, AttemptDocument } from './attempt.schema';
import { UpsertQuestionDto } from './dto/upsert-question.dto';
import { Question, QuestionDocument } from './question.schema';
import { QuestionSet, QuestionSetDocument } from './question-set.schema';

@Injectable()
export class QuizService {
  constructor(
    @InjectModel(Question.name)
    private readonly questions: Model<QuestionDocument>,
    @InjectModel(QuestionSet.name)
    private readonly sets: Model<QuestionSetDocument>,
    @InjectModel(Attempt.name)
    private readonly attempts: Model<AttemptDocument>,
    @InjectModel(AttemptHistory.name)
    private readonly attemptHistories: Model<AttemptHistoryDocument>,
    @InjectModel(Lesson.name) private readonly lessons: Model<LessonDocument>,
    @InjectModel(Progress.name)
    private readonly progress: Model<ProgressDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
    @InjectModel(Group.name) private readonly groups: Model<GroupDocument>,
  ) {}

  async seedStudyQuizzes() {
    copyStudyQuizAssets();
    for (const item of STUDY_LESSONS) {
      const lesson = await this.lessons.findOne({ title: item.title });
      if (!lesson) {
        continue;
      }
      const media = STUDY_MEDIA[item.title] ?? [];
      const existing = await this.questions
        .find({ lessonId: lesson._id })
        .sort({ order: 1, createdAt: 1 });
      if (!existing.length) {
        await this.questions.insertMany(
          item.questions.map((question, index) => ({
            ...question,
            lessonId: lesson._id,
            order: index + 1,
            promptAttachment: attachmentFromMedia(media[index]),
            optionAttachments: [],
          })),
        );
        continue;
      }
      for (const [index, studyQuestion] of item.questions.entries()) {
        const matches = existing.filter(
          (question) =>
            question.prompt === studyQuestion.prompt &&
            JSON.stringify(question.options) ===
              JSON.stringify(studyQuestion.options),
        );
        const [keep, ...dupes] = matches;
        for (const dupe of dupes) {
          await this.questions.deleteOne({ _id: dupe._id });
        }
        if (!keep) {
          await this.questions.create({
            ...studyQuestion,
            lessonId: lesson._id,
            order: index + 1,
            promptAttachment: attachmentFromMedia(media[index]),
            optionAttachments: [],
          });
          continue;
        }
        keep.order = index + 1;
        keep.promptAttachment = attachmentFromMedia(media[index]);
        await keep.save();
      }
    }
  }

  async listSets() {
    const sets = await this.sets.find().sort({ createdAt: -1 }).lean();
    const counts = await this.questions.aggregate<{
      _id: Types.ObjectId;
      count: number;
    }>([
      { $match: { setId: { $ne: null } } },
      { $group: { _id: '$setId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((row) => [String(row._id), row.count]));
    return sets.map((set) => ({
      id: String(set._id),
      name: set.name,
      questionCount: countMap.get(String(set._id)) ?? 0,
    }));
  }

  async createSet(name: string) {
    const set = await this.sets.create({ name: name.trim() });
    return { id: String(set._id), name: set.name, questionCount: 0 };
  }

  async renameSet(id: string, name: string) {
    const set = await this.sets.findByIdAndUpdate(
      id,
      { name: name.trim() },
      { returnDocument: 'after' },
    );
    if (!set) {
      throw new NotFoundException('المجموعة غير موجودة');
    }
    return { id: String(set._id), name: set.name };
  }

  async copySet(id: string) {
    const set = await this.sets.findById(id);
    if (!set) {
      throw new NotFoundException('المجموعة غير موجودة');
    }
    const copy = await this.sets.create({ name: `${set.name} (نسخة)` });
    const questions = await this.questions.find({ setId: set._id }).lean();
    if (questions.length) {
      await this.questions.insertMany(
        questions.map((question) => ({
          prompt: question.prompt,
          options: question.options,
          correctIndex: question.correctIndex,
          imagePath: question.imagePath ?? '',
          promptAttachment: this.readAttachment(question),
          optionAttachments: this.readOptionAttachments(question),
          setId: copy._id,
          order: question.order,
        })),
      );
    }
    return {
      id: String(copy._id),
      name: copy.name,
      questionCount: questions.length,
    };
  }

  async questionAnalysis(groupId?: string, lessonId?: string) {
    const attemptFilter = await this.attemptFilter({ groupId, lessonId });
    const [attempts, lessons] = await Promise.all([
      this.attempts.find(attemptFilter).lean(),
      this.lessons.find().sort({ order: 1 }).lean(),
    ]);
    const lessonMap = new Map(
      lessons.map((lesson) => [String(lesson._id), lesson]),
    );
    const stats = new Map<
      string,
      {
        lessonId: string;
        lessonTitle: string;
        lessonOrder: number;
        order: number;
        prompt: string;
        total: number;
        correct: number;
      }
    >();
    for (const attempt of attempts) {
      const lessonId = String(attempt.lessonId);
      const lesson = lessonMap.get(lessonId);
      attempt.items.forEach((item, index) => {
        const key = `${lessonId}:${index}`;
        const current = stats.get(key) ?? {
          lessonId,
          lessonTitle: lesson?.title ?? '',
          lessonOrder: lesson?.order ?? 0,
          order: index + 1,
          prompt: item.prompt,
          total: 0,
          correct: 0,
        };
        current.total += 1;
        if (item.chosenIndex === item.correctIndex) {
          current.correct += 1;
        }
        stats.set(key, current);
      });
    }
    return [...stats.values()]
      .sort(
        (left, right) =>
          left.lessonOrder - right.lessonOrder || left.order - right.order,
      )
      .map((row) => ({
        ...row,
        percent: row.total ? Math.round((row.correct / row.total) * 100) : 0,
      }));
  }

  async removeSet(id: string) {
    const set = await this.sets.findByIdAndDelete(id);
    if (!set) {
      throw new NotFoundException('المجموعة غير موجودة');
    }
    await this.questions.deleteMany({ setId: set._id });
    await this.lessons.updateMany({}, { $pull: { setIds: set._id } });
    return { ok: true };
  }

  async listQuestions(filter: { lessonId?: string; setId?: string }) {
    const query: Record<string, unknown> = {};
    if (filter.lessonId) {
      query.lessonId = new Types.ObjectId(filter.lessonId);
    }
    if (filter.setId) {
      query.setId = new Types.ObjectId(filter.setId);
    }
    const items = await this.questions
      .find(query)
      .sort({ order: 1, createdAt: 1 })
      .lean();
    const ids = items.map((item) => String(item._id));
    const used = ids.length
      ? await this.attempts.distinct('items.questionId', {
          'items.questionId': { $in: ids },
        })
      : [];
    const usedSet = new Set(used.map((id) => String(id)));
    return items.map((item) => ({
      ...this.toAdminQuestion(item),
      hasAttempts: usedSet.has(String(item._id)),
    }));
  }

  async createQuestion(dto: UpsertQuestionDto) {
    this.validateQuestion(dto);
    const order = (await this.questions.countDocuments()) + 1;
    const promptAttachment = this.attachmentFromDto(dto);
    const question = await this.questions.create({
      prompt: dto.prompt.trim(),
      options: dto.options.map((option) => option.trim()),
      correctIndex: dto.correctIndex,
      lessonId: dto.lessonId ? new Types.ObjectId(dto.lessonId) : undefined,
      setId: dto.setId ? new Types.ObjectId(dto.setId) : undefined,
      imagePath: promptAttachment.imagePath,
      promptAttachment,
      optionAttachments: this.optionAttachmentsFromDto(dto),
      order,
    });
    return this.toAdminQuestion(question);
  }

  async updateQuestion(id: string, dto: UpsertQuestionDto) {
    this.validateQuestion(dto);
    const promptAttachment = this.attachmentFromDto(dto);
    const question = await this.questions.findByIdAndUpdate(
      id,
      {
        prompt: dto.prompt.trim(),
        options: dto.options.map((option) => option.trim()),
        correctIndex: dto.correctIndex,
        lessonId: dto.lessonId ? new Types.ObjectId(dto.lessonId) : undefined,
        setId: dto.setId ? new Types.ObjectId(dto.setId) : undefined,
        imagePath: promptAttachment.imagePath,
        promptAttachment,
        optionAttachments: this.optionAttachmentsFromDto(dto),
      },
      { returnDocument: 'after' },
    );
    if (!question) {
      throw new NotFoundException('السؤال غير موجود');
    }
    return this.toAdminQuestion(question);
  }

  async removeQuestion(id: string) {
    const question = await this.questions.findByIdAndDelete(id);
    if (!question) {
      throw new NotFoundException('السؤال غير موجود');
    }
    return { ok: true };
  }

  async linkSets(lessonId: string, setIds: string[]) {
    const lesson = await this.lessons.findByIdAndUpdate(
      lessonId,
      { setIds: setIds.map((id) => new Types.ObjectId(id)) },
      { returnDocument: 'after' },
    );
    if (!lesson) {
      throw new NotFoundException('الدرس غير موجود');
    }
    return { setIds: lesson.setIds.map((id) => String(id)) };
  }

  async getStudentQuiz(studentId: string, lessonKey: string) {
    const { lesson } = await this.requireAssignedLesson(studentId, lessonKey);
    const mode = await this.studentMode(studentId);
    const attempt = await this.attempts.findOne({
      studentId: new Types.ObjectId(studentId),
      lessonId: lesson._id,
    });
    if (attempt) {
      return this.toResult(attempt, mode);
    }
    const questions = await this.collectQuestions(lesson);
    return {
      submitted: false,
      questions: questions.map((question, index) => ({
        index,
        prompt: question.prompt,
        options: question.options,
        imagePath: question.imagePath ?? '',
        promptAttachment: this.studentAttachment(
          this.readAttachment(question),
          mode,
        ),
        optionAttachments: this.readOptionAttachments(question).map((item) =>
          this.studentAttachment(item, mode),
        ),
      })),
    };
  }

  async submitStudentQuiz(
    studentId: string,
    lessonKey: string,
    answers: number[],
  ) {
    const { lesson } = await this.requireAssignedLesson(studentId, lessonKey);
    const mode = await this.studentMode(studentId);
    const existing = await this.attempts.findOne({
      studentId: new Types.ObjectId(studentId),
      lessonId: lesson._id,
    });
    if (existing) {
      return this.toResult(existing, mode);
    }
    const questions = await this.collectQuestions(lesson);
    if (!questions.length) {
      throw new BadRequestException('لا يوجد اختبار لهذا الدرس');
    }
    if (answers.length !== questions.length) {
      throw new BadRequestException('أجب عن كل الأسئلة');
    }
    const items = questions.map((question, index) => ({
      questionId: String(question._id),
      prompt: question.prompt,
      options: question.options,
      correctIndex: question.correctIndex,
      chosenIndex: answers[index],
      imagePath: question.imagePath ?? '',
      promptAttachment: this.readAttachment(question),
      optionAttachments: this.readOptionAttachments(question),
    }));
    const score = items.filter(
      (item) => item.chosenIndex === item.correctIndex,
    ).length;
    const previousAttempts = await this.attemptHistories.countDocuments({
      studentId: new Types.ObjectId(studentId),
      lessonId: lesson._id,
    });
    const attempt = await this.attempts.create({
      studentId: new Types.ObjectId(studentId),
      lessonId: lesson._id,
      items,
      score,
      total: items.length,
      attemptNumber: previousAttempts + 1,
    });
    await this.progress.findOneAndUpdate(
      { studentId: new Types.ObjectId(studentId), lessonId: lesson._id },
      { status: 'quiz_done', score, quizTotal: items.length },
      { upsert: true },
    );
    return this.toResult(attempt, mode);
  }

  async resetAttempt(studentId: string, lessonId: string) {
    const studentObjectId = new Types.ObjectId(studentId);
    const lessonObjectId = new Types.ObjectId(lessonId);
    const current = await this.attempts.findOne({
      studentId: studentObjectId,
      lessonId: lessonObjectId,
    });
    if (current) {
      await this.attemptHistories.updateOne(
        {
          studentId: studentObjectId,
          lessonId: lessonObjectId,
          attemptNumber: current.attemptNumber || 1,
        },
        {
          $set: {
            items: current.items,
            score: current.score,
            total: current.total,
          },
        },
        { upsert: true },
      );
    }
    await this.attempts.deleteOne({
      studentId: studentObjectId,
      lessonId: lessonObjectId,
    });
    await this.progress.findOneAndUpdate(
      {
        studentId: new Types.ObjectId(studentId),
        lessonId: new Types.ObjectId(lessonId),
      },
      { status: 'in_progress', score: null, quizTotal: null },
    );
    return { ok: true };
  }

  async listResults(
    page = 1,
    limit = 20,
    q?: string,
    groupId?: string,
    lessonId?: string,
  ) {
    const skip = (Math.max(page, 1) - 1) * limit;
    const filter = await this.attemptFilter({ q, groupId, lessonId });
    const [attempts, total] = await Promise.all([
      this.attempts
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.attempts.countDocuments(filter),
    ]);
    const students = await this.students.find().lean();
    const lessons = await this.lessons.find().lean();
    const groups = await this.groups.find().lean();
    const studentMap = new Map(
      students.map((student) => [String(student._id), student]),
    );
    const lessonMap = new Map(
      lessons.map((lesson) => [String(lesson._id), lesson]),
    );
    const groupMap = new Map(groups.map((group) => [String(group._id), group]));
    return {
      page: Math.max(page, 1),
      limit,
      total,
      items: attempts.map((attempt) => {
        const student = studentMap.get(String(attempt.studentId));
        const group = student
          ? groupMap.get(String(student.groupId))
          : undefined;
        return {
          id: String(attempt._id),
          studentId: String(attempt.studentId),
          studentCode: student?.code ?? '',
          groupId: student ? String(student.groupId) : '',
          groupName: group?.name ?? '',
          lessonId: String(attempt.lessonId),
          lessonTitle: lessonMap.get(String(attempt.lessonId))?.title ?? '',
          score: attempt.score,
          total: attempt.total,
          attemptCount: attempt.attemptNumber || 1,
        };
      }),
    };
  }

  private async attemptFilter(input: {
    q?: string;
    groupId?: string;
    lessonId?: string;
  }) {
    const filter: Record<string, unknown> = {};
    if (input.lessonId && Types.ObjectId.isValid(input.lessonId)) {
      filter.lessonId = new Types.ObjectId(input.lessonId);
    }
    const studentQuery: Record<string, unknown> = {};
    if (input.groupId && Types.ObjectId.isValid(input.groupId)) {
      studentQuery.groupId = new Types.ObjectId(input.groupId);
    }
    if (input.q?.trim()) {
      studentQuery.code = {
        $regex: normalizeCode(input.q),
        $options: 'i',
      };
    }
    if (Object.keys(studentQuery).length) {
      const matched = await this.students
        .find(studentQuery)
        .select('_id')
        .lean();
      filter.studentId = { $in: matched.map((student) => student._id) };
    }
    return filter;
  }

  private async collectQuestions(lesson: LessonDocument) {
    const own = await this.questions
      .find({ lessonId: lesson._id })
      .sort({ order: 1 })
      .lean();
    const linked = lesson.setIds?.length
      ? await this.questions
          .find({ setId: { $in: lesson.setIds } })
          .sort({ order: 1 })
          .lean()
      : [];
    return [...linked, ...own];
  }

  private async requireAssignedLesson(studentId: string, lessonKey: string) {
    const student = await this.students.findById(studentId);
    if (!student) {
      throw new ForbiddenException('يلزم تسجيل الدخول');
    }
    const lesson = Types.ObjectId.isValid(lessonKey)
      ? await this.lessons.findById(lessonKey)
      : await this.lessons.findOne({ code: lessonKey.trim().toUpperCase() });
    if (!lesson || lesson.status !== 'published') {
      throw new NotFoundException('الدرس غير موجود');
    }
    const assigned = lesson.groupIds.some(
      (groupId) => String(groupId) === String(student.groupId),
    );
    if (!assigned) {
      throw new ForbiddenException('هذا الدرس غير معيّن لمجموعتك');
    }
    return { student, lesson };
  }

  async setLessons(id: string) {
    const lessons = await this.lessons
      .find({ setIds: new Types.ObjectId(id) })
      .lean();
    return lessons.map((lesson) => ({
      id: String(lesson._id),
      title: lesson.title,
    }));
  }

  async copyLessonQuestions(
    sourceLessonId: string,
    target: { lessonId?: string; setId?: string },
  ) {
    if (!target.lessonId && !target.setId) {
      throw new BadRequestException('حدد درساً أو مجموعة لنسخ الأسئلة إليها');
    }
    const source = await this.lessons.findById(sourceLessonId);
    if (!source) {
      throw new NotFoundException('الدرس غير موجود');
    }
    const questions = await this.collectQuestions(source);
    if (!questions.length) {
      return { copied: 0 };
    }
    const start = (await this.questions.countDocuments()) + 1;
    await this.questions.insertMany(
      questions.map((question, index) => ({
        prompt: question.prompt,
        options: question.options,
        correctIndex: question.correctIndex,
        imagePath: question.imagePath ?? '',
        promptAttachment: this.readAttachment(question),
        optionAttachments: this.readOptionAttachments(question),
        lessonId: target.lessonId
          ? new Types.ObjectId(target.lessonId)
          : undefined,
        setId: target.setId ? new Types.ObjectId(target.setId) : undefined,
        order: start + index,
      })),
    );
    return { copied: questions.length };
  }

  async saveQuestionsAsSet(name: string, questionIds: string[]) {
    const set = await this.sets.create({ name: name.trim() });
    const questions = await this.questions
      .find({ _id: { $in: questionIds } })
      .lean();
    if (questions.length) {
      await this.questions.insertMany(
        questions.map((question, index) => ({
          prompt: question.prompt,
          options: question.options,
          correctIndex: question.correctIndex,
          imagePath: question.imagePath ?? '',
          promptAttachment: this.readAttachment(question),
          optionAttachments: this.readOptionAttachments(question),
          setId: set._id,
          order: index + 1,
        })),
      );
    }
    return {
      id: String(set._id),
      name: set.name,
      questionCount: questions.length,
    };
  }

  async reorderQuestions(ids: string[]) {
    await Promise.all(
      ids.map((id, index) =>
        this.questions.findByIdAndUpdate(id, { order: index + 1 }),
      ),
    );
    return { ok: true };
  }

  private validateQuestion(dto: UpsertQuestionDto) {
    if (dto.correctIndex >= dto.options.length) {
      throw new BadRequestException('رقم الإجابة الصحيحة غير صالح');
    }
    if (!dto.lessonId && !dto.setId) {
      throw new BadRequestException('اربط السؤال بدرس أو مجموعة أسئلة');
    }
    const promptAttachment = this.attachmentFromDto(dto);
    this.validateAttachment(promptAttachment);
    for (const attachment of this.optionAttachmentsFromDto(dto)) {
      this.validateAttachment(attachment);
    }
  }

  private validateAttachment(attachment: QuestionAttachment) {
    if (attachment.kind === 'image' && !attachment.imagePath) {
      throw new BadRequestException('ارفع صورة للمرفق');
    }
    if (attachment.kind === 'solid') {
      if (!isShapeId(attachment.shapeId)) {
        throw new BadRequestException('مجسم المرفق غير معروف');
      }
      if (attachment.display === 'static' && !attachment.snapshotPath) {
        throw new BadRequestException('احفظ لقطة للمجسم قبل إضافة السؤال');
      }
    }
  }

  private attachmentFromDto(dto: UpsertQuestionDto) {
    if (dto.promptAttachment) {
      const attachment = normalizeAttachment(dto.promptAttachment);
      attachment.params = normalizeParams(attachment.params);
      return attachment;
    }
    if (dto.imagePath?.trim()) {
      return normalizeAttachment({
        kind: 'image',
        imagePath: dto.imagePath.trim(),
      });
    }
    return emptyAttachment();
  }

  private optionAttachmentsFromDto(dto: UpsertQuestionDto) {
    return dto.options.map((_, index) => {
      const attachment = normalizeAttachment(dto.optionAttachments?.[index]);
      attachment.params = normalizeParams(attachment.params);
      return attachment;
    });
  }

  private readAttachment(question: {
    imagePath?: string;
    promptAttachment?: QuestionAttachment;
  }) {
    if (
      question.promptAttachment?.kind &&
      question.promptAttachment.kind !== 'none'
    ) {
      return normalizeAttachment(question.promptAttachment);
    }
    if (question.imagePath) {
      return normalizeAttachment({
        kind: 'image',
        imagePath: question.imagePath,
      });
    }
    return emptyAttachment();
  }

  private readOptionAttachments(question: {
    options: string[];
    optionAttachments?: QuestionAttachment[];
  }) {
    return question.options.map((_, index) =>
      normalizeAttachment(question.optionAttachments?.[index]),
    );
  }

  private publicAttachment(attachment: QuestionAttachment) {
    if (attachment.kind === 'solid' && attachment.display === 'static') {
      return {
        kind: 'solid' as const,
        display: 'static' as const,
        snapshotPath: attachment.snapshotPath,
        visibleLabels: attachment.visibleLabels,
      };
    }
    if (attachment.kind === 'solid') {
      return {
        kind: 'solid' as const,
        display: 'rotatable' as const,
        shapeId: attachment.shapeId,
        params: attachment.params,
        visibleLabels: attachment.visibleLabels,
      };
    }
    if (attachment.kind === 'image') {
      return { kind: 'image' as const, imagePath: attachment.imagePath };
    }
    return { kind: 'none' as const };
  }

  private studentAttachment(
    attachment: QuestionAttachment,
    mode: 'video' | '3d',
  ) {
    if (mode === 'video' && attachment.kind === 'solid') {
      if (attachment.snapshotPath) {
        return { kind: 'image' as const, imagePath: attachment.snapshotPath };
      }
      return { kind: 'none' as const };
    }
    return this.publicAttachment(attachment);
  }

  private async studentMode(studentId: string): Promise<'video' | '3d'> {
    const student = await this.students.findById(studentId);
    if (!student) {
      throw new ForbiddenException('يلزم تسجيل الدخول');
    }
    const group = await this.groups.findById(student.groupId);
    return group?.mode === '3d' ? '3d' : 'video';
  }

  private toAdminQuestion(question: {
    _id: Types.ObjectId;
    prompt: string;
    options: string[];
    correctIndex: number;
    lessonId?: Types.ObjectId;
    setId?: Types.ObjectId;
    order: number;
    imagePath?: string;
    promptAttachment?: QuestionAttachment;
    optionAttachments?: QuestionAttachment[];
  }) {
    return {
      id: String(question._id),
      prompt: question.prompt,
      options: question.options,
      correctIndex: question.correctIndex,
      lessonId: question.lessonId ? String(question.lessonId) : null,
      setId: question.setId ? String(question.setId) : null,
      order: question.order,
      imagePath: question.imagePath ?? '',
      promptAttachment: this.readAttachment(question),
      optionAttachments: this.readOptionAttachments(question),
    };
  }

  private toResult(attempt: AttemptDocument, mode: 'video' | '3d') {
    return {
      submitted: true,
      score: attempt.score,
      total: attempt.total,
      items: attempt.items.map((item, index) => ({
        index,
        prompt: item.prompt,
        options: item.options,
        chosenIndex: item.chosenIndex,
        correctIndex: item.correctIndex,
        correct: item.chosenIndex === item.correctIndex,
        imagePath: item.imagePath ?? '',
        promptAttachment: this.studentAttachment(
          this.readAttachment({
            imagePath: item.imagePath,
            promptAttachment: item.promptAttachment,
          }),
          mode,
        ),
        optionAttachments: this.readOptionAttachments(item).map((attachment) =>
          this.studentAttachment(attachment, mode),
        ),
      })),
    };
  }
}
