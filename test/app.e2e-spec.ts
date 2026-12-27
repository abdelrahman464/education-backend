import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as os from 'os';
import mongoose from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

type GroupRow = { id: string; code: string; name: string };
type LoginAdmin = { token: string };
type StudentRow = { code: string };
type StudentLogin = {
  student: {
    code: string;
    groupCode: string;
    mode?: string;
    capacity?: string;
  };
};
type ErrorBody = { message: string };

describe('Milestone 1 (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken = '';
  let groupCode = '';
  let otherGroupCode = '';
  let groupId = '';
  let studentCode = '';

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI as string, {
      runtimeAdapters: { os },
    });
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('logs in the seeded admin', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/admin/login')
      .send({ email: 'admin@school.local', password: 'ChangeMe123!' })
      .expect(201);
    const body = res.body as LoginAdmin;
    adminToken = body.token;
    expect(adminToken).toBeTruthy();
  });

  it('lists the four seeded groups', async () => {
    const res = await request(app.getHttpServer())
      .get('/admin/groups')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const body = res.body as GroupRow[];
    expect(body).toHaveLength(4);
    groupId = body[0].id;
    groupCode = body[0].code;
    otherGroupCode = body[1].code;
  });

  it('renames a group without changing its code', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/admin/groups/${groupId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'مجموعة تجريبية' })
      .expect(200);
    const body = res.body as GroupRow;
    expect(body.name).toBe('مجموعة تجريبية');
    expect(body.code).toBe(groupCode);
  });

  it('creates a student in a group', async () => {
    const res = await request(app.getHttpServer())
      .post('/admin/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ groupId })
      .expect(201);
    const body = res.body as StudentRow;
    studentCode = body.code;
    expect(studentCode).toMatch(/^ST-/);
  });

  it('rejects a student from another group with the Arabic message', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/student/login')
      .send({ groupCode: otherGroupCode, studentCode })
      .expect(401);
    const body = res.body as ErrorBody;
    expect(body.message).toBe('هذا الكود لا يتبع هذه المجموعة');
  });

  it('logs in a student who belongs to the group', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/student/login')
      .send({ groupCode, studentCode })
      .expect(201);
    const body = res.body as StudentLogin;
    expect(body.student.code).toBe(studentCode);
    expect(body.student.groupCode).toBe(groupCode);
    expect(body.student.mode).toBeUndefined();
    expect(body.student.capacity).toBeUndefined();
  });

  it('hides capacity and mode on the public group page', async () => {
    const res = await request(app.getHttpServer())
      .get(`/public/groups/${groupCode}`)
      .expect(200);
    expect(res.body).toEqual({ code: groupCode, name: 'مجموعة تجريبية' });
  });
});
