import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Lesson, LessonDocument } from '../lessons/lesson.schema';
import { Progress, ProgressDocument } from '../lessons/progress.schema';
import { Student, StudentDocument } from '../students/student.schema';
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
    @InjectModel(Lesson.name) private readonly lessons: Model<LessonDocument>,
    @InjectModel(Progress.name)
    private readonly progress: Model<ProgressDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
  ) {}

  async seedPyramidQuiz() {
    const lesson = await this.lessons.findOne({
      title: 'الهرم: المساحة والحجم',
    });
    if (!lesson) {
      return;
    }
    const count = await this.questions.countDocuments({ lessonId: lesson._id });
    if (count > 0) {
      return;
    }
    const items = [
      {
        prompt: 'هرم رباعي منتظم طول ضلع قاعدته ٦ سم وارتفاعه ٤ سم. ما حجمه؟',
        options: ['١٤٤ سم³', '٤٨ سم³', '٧٢ سم³', '٢٤ سم³'],
        correctIndex: 1,
      },
      {
        prompt: 'ما مساحة قاعدة هذا الهرم؟',
        options: ['١٢ سم²', '٢٤ سم²', '٣٦ سم²', '٤٨ سم²'],
        correctIndex: 2,
      },
      {
        prompt: 'الارتفاع الجانبي لهذا الهرم يساوي',
        options: ['٤ سم', '٥ سم', '٦ سم', '٣ سم'],
        correctIndex: 1,
      },
      {
        prompt: 'المساحة الجانبية = ½ × محيط القاعدة ×',
        options: ['الارتفاع', 'الضلع', 'الارتفاع الجانبي', 'الحجم'],
        correctIndex: 2,
      },
      {
        prompt: 'حجم الهرم = ⅓ × مساحة القاعدة ×',
        options: ['المحيط', 'الارتفاع الجانبي', 'الضلع', 'الارتفاع'],
        correctIndex: 3,
      },
    ];
    await this.questions.insertMany(
      items.map((item, index) => ({
        ...item,
        lessonId: lesson._id,
        order: index + 1,
      })),
    );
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
    return items.map((item) => this.toAdminQuestion(item));
  }

  async createQuestion(dto: UpsertQuestionDto) {
    this.validateQuestion(dto);
    const order = (await this.questions.countDocuments()) + 1;
    const question = await this.questions.create({
      prompt: dto.prompt.trim(),
      options: dto.options.map((option) => option.trim()),
      correctIndex: dto.correctIndex,
      lessonId: dto.lessonId ? new Types.ObjectId(dto.lessonId) : undefined,
      setId: dto.setId ? new Types.ObjectId(dto.setId) : undefined,
      order,
    });
    return this.toAdminQuestion(question);
  }

  async updateQuestion(id: string, dto: UpsertQuestionDto) {
    this.validateQuestion(dto);
    const question = await this.questions.findByIdAndUpdate(
      id,
      {
        prompt: dto.prompt.trim(),
        options: dto.options.map((option) => option.trim()),
        correctIndex: dto.correctIndex,
        lessonId: dto.lessonId ? new Types.ObjectId(dto.lessonId) : undefined,
        setId: dto.setId ? new Types.ObjectId(dto.setId) : undefined,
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
    const attempt = await this.attempts.findOne({
      studentId: new Types.ObjectId(studentId),
      lessonId: lesson._id,
    });
    if (attempt) {
      return this.toResult(attempt);
    }
    const questions = await this.collectQuestions(lesson);
    return {
      submitted: false,
      questions: questions.map((question, index) => ({
        index,
        prompt: question.prompt,
        options: question.options,
      })),
    };
  }

  async submitStudentQuiz(
    studentId: string,
    lessonKey: string,
    answers: number[],
  ) {
    const { lesson } = await this.requireAssignedLesson(studentId, lessonKey);
    const existing = await this.attempts.findOne({
      studentId: new Types.ObjectId(studentId),
      lessonId: lesson._id,
    });
    if (existing) {
      return this.toResult(existing);
    }
    const questions = await this.collectQuestions(lesson);
    if (!questions.length) {
      throw new BadRequestException('لا يوجد اختبار لهذا الدرس');
    }
    if (answers.length !== questions.length) {
      throw new BadRequestException('أجب عن كل الأسئلة');
    }
    const items = questions.map((question, index) => ({
      prompt: question.prompt,
      options: question.options,
      correctIndex: question.correctIndex,
      chosenIndex: answers[index],
    }));
    const score = items.filter(
      (item) => item.chosenIndex === item.correctIndex,
    ).length;
    const attempt = await this.attempts.create({
      studentId: new Types.ObjectId(studentId),
      lessonId: lesson._id,
      items,
      score,
      total: items.length,
    });
    await this.progress.findOneAndUpdate(
      { studentId: new Types.ObjectId(studentId), lessonId: lesson._id },
      { status: 'quiz_done', score, quizTotal: items.length },
      { upsert: true },
    );
    return this.toResult(attempt);
  }

  async resetAttempt(studentId: string, lessonId: string) {
    await this.attempts.deleteOne({
      studentId: new Types.ObjectId(studentId),
      lessonId: new Types.ObjectId(lessonId),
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

  async listResults() {
    const attempts = await this.attempts.find().sort({ createdAt: -1 }).lean();
    const students = await this.students.find().lean();
    const lessons = await this.lessons.find().lean();
    const studentMap = new Map(
      students.map((student) => [String(student._id), student]),
    );
    const lessonMap = new Map(
      lessons.map((lesson) => [String(lesson._id), lesson]),
    );
    return attempts.map((attempt) => ({
      id: String(attempt._id),
      studentId: String(attempt.studentId),
      studentCode: studentMap.get(String(attempt.studentId))?.code ?? '',
      lessonId: String(attempt.lessonId),
      lessonTitle: lessonMap.get(String(attempt.lessonId))?.title ?? '',
      score: attempt.score,
      total: attempt.total,
    }));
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

  private validateQuestion(dto: UpsertQuestionDto) {
    if (dto.correctIndex >= dto.options.length) {
      throw new BadRequestException('رقم الإجابة الصحيحة غير صالح');
    }
    if (!dto.lessonId && !dto.setId) {
      throw new BadRequestException('اربط السؤال بدرس أو مجموعة أسئلة');
    }
  }

  private toAdminQuestion(question: {
    _id: Types.ObjectId;
    prompt: string;
    options: string[];
    correctIndex: number;
    lessonId?: Types.ObjectId;
    setId?: Types.ObjectId;
    order: number;
  }) {
    return {
      id: String(question._id),
      prompt: question.prompt,
      options: question.options,
      correctIndex: question.correctIndex,
      lessonId: question.lessonId ? String(question.lessonId) : null,
      setId: question.setId ? String(question.setId) : null,
      order: question.order,
    };
  }

  private toResult(attempt: AttemptDocument) {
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
      })),
    };
  }
}
