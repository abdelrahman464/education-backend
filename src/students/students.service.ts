import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { generateStudentCode, normalizeCode } from '../common/codes';
import { Group, GroupDocument } from '../groups/group.schema';
import { ListStudentsDto } from './dto/list-students.dto';
import { Student, StudentDocument } from './student.schema';

@Injectable()
export class StudentsService {
  constructor(
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
    @InjectModel(Group.name) private readonly groups: Model<GroupDocument>,
  ) {}

  async uniqueStudentCode(): Promise<string> {
    for (let i = 0; i < 20; i += 1) {
      const code = generateStudentCode();
      const exists = await this.students.exists({ code });
      if (!exists) {
        return code;
      }
    }
    throw new Error('تعذر توليد كود طالب فريد');
  }

  async create(groupId: string) {
    await this.requireGroup(groupId);
    const student = await this.students.create({
      code: await this.uniqueStudentCode(),
      groupId: new Types.ObjectId(groupId),
    });
    return this.toAdmin(student);
  }

  async updateGroup(id: string, groupId: string) {
    await this.requireGroup(groupId);
    const student = await this.students.findByIdAndUpdate(
      id,
      { groupId: new Types.ObjectId(groupId) },
      { returnDocument: 'after' },
    );
    if (!student) {
      throw new NotFoundException('الطالب غير موجود');
    }
    return this.toAdmin(student);
  }

  async remove(id: string) {
    const student = await this.students.findByIdAndDelete(id);
    if (!student) {
      throw new NotFoundException('الطالب غير موجود');
    }
    return { ok: true };
  }

  async list(query: ListStudentsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {};
    if (query.groupId) {
      filter.groupId = new Types.ObjectId(query.groupId);
    }
    if (query.q?.trim()) {
      filter.code = { $regex: normalizeCode(query.q), $options: 'i' };
    }
    const [items, total] = await Promise.all([
      this.students
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.students.countDocuments(filter),
    ]);
    const groupIds = [...new Set(items.map((item) => String(item.groupId)))];
    const groups = await this.groups.find({ _id: { $in: groupIds } }).lean();
    const groupMap = new Map(groups.map((group) => [String(group._id), group]));
    return {
      page,
      limit,
      total,
      items: items.map((item) => {
        const group = groupMap.get(String(item.groupId));
        return {
          id: String(item._id),
          code: item.code,
          groupId: String(item.groupId),
          groupName: group?.name ?? '',
          lastLoginAt: item.lastLoginAt ?? null,
        };
      }),
    };
  }

  async importCsv(buffer: Buffer) {
    const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      throw new BadRequestException('ملف CSV فارغ أو بلا صفوف');
    }
    const header = lines[0].split(',').map((cell) => cell.trim().toLowerCase());
    const groupIndex = header.indexOf('groupcode');
    if (groupIndex === -1) {
      throw new BadRequestException('يجب أن يحتوي الملف على عمود groupCode');
    }
    const created: string[] = [];
    const errors: { line: number; message: string }[] = [];
    for (let i = 1; i < lines.length; i += 1) {
      const cells = lines[i].split(',').map((cell) => cell.trim());
      const groupCode = normalizeCode(cells[groupIndex] ?? '');
      const group = await this.groups.findOne({ code: groupCode });
      if (!group) {
        errors.push({
          line: i + 1,
          message: `مجموعة غير موجودة: ${groupCode}`,
        });
        continue;
      }
      const student = await this.students.create({
        code: await this.uniqueStudentCode(),
        groupId: group._id,
      });
      created.push(student.code);
    }
    return { createdCount: created.length, created, errors };
  }

  private async requireGroup(groupId: string) {
    const group = await this.groups.findById(groupId);
    if (!group) {
      throw new BadRequestException('المجموعة غير موجودة');
    }
    return group;
  }

  private toAdmin(student: StudentDocument) {
    return {
      id: String(student._id),
      code: student.code,
      groupId: String(student.groupId),
      lastLoginAt: student.lastLoginAt ?? null,
    };
  }
}
