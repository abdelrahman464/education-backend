import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import { Model } from 'mongoose';
import { Admin, AdminDocument } from '../admin/admin.schema';
import { JwtPayload } from '../common/auth.types';
import { normalizeCode } from '../common/codes';
import { GroupsService } from '../groups/groups.service';
import { Student, StudentDocument } from '../students/student.schema';
import { LoginRateLimitService } from './login-rate-limit.service';

const WRONG_GROUP_MESSAGE = 'هذا الكود لا يتبع هذه المجموعة';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Admin.name) private readonly admins: Model<AdminDocument>,
    @InjectModel(Student.name)
    private readonly students: Model<StudentDocument>,
    private readonly groups: GroupsService,
    private readonly jwt: JwtService,
    private readonly rateLimit: LoginRateLimitService,
  ) {}

  async loginAdmin(email: string, password: string) {
    const admin = await this.admins.findOne({
      email: email.toLowerCase().trim(),
    });
    if (!admin || !(await argon2.verify(admin.passwordHash, password))) {
      throw new UnauthorizedException('البريد أو كلمة المرور غير صحيحة');
    }
    const payload: JwtPayload = {
      sub: String(admin._id),
      role: 'admin',
      email: admin.email,
    };
    return {
      token: await this.jwt.signAsync(payload),
      admin: { email: admin.email },
    };
  }

  async loginStudent(groupCodeRaw: string, studentCodeRaw: string) {
    const groupCode = normalizeCode(groupCodeRaw);
    const studentCode = normalizeCode(studentCodeRaw);
    this.rateLimit.assertAllowed(studentCode);

    const group = await this.groups.findByCode(groupCode);
    const student = await this.students.findOne({ code: studentCode });
    if (!group || !student || String(student.groupId) !== String(group._id)) {
      this.rateLimit.recordFailure(studentCode);
      throw new UnauthorizedException(WRONG_GROUP_MESSAGE);
    }

    student.lastLoginAt = new Date();
    await student.save();
    this.rateLimit.reset(studentCode);

    const payload: JwtPayload = {
      sub: String(student._id),
      role: 'student',
      groupId: String(group._id),
      studentCode: student.code,
    };
    return {
      token: await this.jwt.signAsync(payload),
      student: {
        code: student.code,
        groupCode: group.code,
      },
    };
  }

  async me(payload: JwtPayload) {
    if (payload.role === 'admin') {
      return { role: 'admin', email: payload.email };
    }
    const student = await this.students.findById(payload.sub);
    if (!student) {
      throw new UnauthorizedException('انتهت الجلسة، سجّل الدخول مرة أخرى');
    }
    const group = await this.groups.findById(String(student.groupId));
    if (!group) {
      throw new UnauthorizedException('انتهت الجلسة، سجّل الدخول مرة أخرى');
    }
    return {
      role: 'student',
      code: student.code,
      groupCode: group.code,
    };
  }
}
