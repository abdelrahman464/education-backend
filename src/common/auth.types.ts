export type UserRole = 'admin' | 'student';

export type JwtPayload = {
  sub: string;
  role: UserRole;
  email?: string;
  groupId?: string;
  studentCode?: string;
};

export type RequestUser = JwtPayload;
