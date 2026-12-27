import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { generateGroupCode } from '../common/codes';
import { Student, StudentDocument } from '../students/student.schema';
import { Group, GroupDocument } from './group.schema';

const SEED_GROUPS = [
  { name: 'مرتفعة · فيديو', capacity: 'high' as const, mode: 'video' as const },
  { name: 'مرتفعة · مجسمات', capacity: 'high' as const, mode: '3d' as const },
  { name: 'منخفضة · فيديو', capacity: 'low' as const, mode: 'video' as const },
  { name: 'منخفضة · مجسمات', capacity: 'low' as const, mode: '3d' as const },
];

@Injectable()
export class GroupsService {
  constructor(
    @InjectModel(Group.name) private readonly groups: Model<GroupDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
  ) {}

  async seedIfEmpty(): Promise<void> {
    const count = await this.groups.countDocuments();
    if (count > 0) {
      return;
    }
    for (const item of SEED_GROUPS) {
      await this.groups.create({
        ...item,
        code: await this.uniqueGroupCode(),
      });
    }
  }

  async uniqueGroupCode(): Promise<string> {
    for (let i = 0; i < 20; i += 1) {
      const code = generateGroupCode();
      const exists = await this.groups.exists({ code });
      if (!exists) {
        return code;
      }
    }
    throw new Error('تعذر توليد كود مجموعة فريد');
  }

  async findByCode(code: string): Promise<GroupDocument | null> {
    return this.groups.findOne({ code });
  }

  async findById(id: string): Promise<GroupDocument | null> {
    return this.groups.findById(id);
  }

  async listForAdmin() {
    const groups = await this.groups
      .find()
      .sort({ capacity: 1, mode: 1 })
      .lean();
    const counts = await this.students.aggregate<{
      _id: string;
      count: number;
    }>([{ $group: { _id: '$groupId', count: { $sum: 1 } } }]);
    const countMap = new Map(counts.map((row) => [String(row._id), row.count]));
    return groups.map((group) => ({
      id: String(group._id),
      name: group.name,
      code: group.code,
      capacity: group.capacity,
      mode: group.mode,
      studentCount: countMap.get(String(group._id)) ?? 0,
    }));
  }

  async rename(id: string, name: string) {
    const group = await this.groups.findByIdAndUpdate(
      id,
      { name: name.trim() },
      { returnDocument: 'after' },
    );
    if (!group) {
      throw new NotFoundException('المجموعة غير موجودة');
    }
    return {
      id: String(group._id),
      name: group.name,
      code: group.code,
      capacity: group.capacity,
      mode: group.mode,
    };
  }

  async getPublicByCode(code: string) {
    const group = await this.groups.findOne({ code }).lean();
    if (!group) {
      throw new NotFoundException('رمز المجموعة غير صحيح');
    }
    return { code: group.code, name: group.name };
  }
}
