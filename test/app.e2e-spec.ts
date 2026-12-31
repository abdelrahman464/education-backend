import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as os from 'os';
import mongoose from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

type GroupRow = {
  id: string;
  code: string;
  name: string;
  mode: 'video' | '3d';
};
type LessonRow = {
  id: string;
  code: string;
  title: string;
  youtubeUrl: string;
  solids: unknown[];
  status: string;
};
type StudentLesson = {
  id: string;
  title: string;
  media: {
    type: 'video' | '3d';
    youtubeUrl?: string;
    youtubeId?: string | null;
    solids?: unknown[];
  };
};
type StudentHome = {
  completed: number;
  total: number;
  items: Array<{ id: string; title: string; status: string }>;
};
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

describe('Milestones 1 and 3 (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken = '';
  let groupCode = '';
  let otherGroupCode = '';
  let groupId = '';
  let studentCode = '';
  let videoGroupId = '';
  let videoGroupCode = '';
  let threeGroupId = '';
  let threeGroupCode = '';
  let leftoverGroupId = '';
  let leftoverGroupCode = '';
  let leftoverStudentCode = '';
  let videoStudentCode = '';
  let threeStudentCode = '';
  let videoToken = '';
  let threeToken = '';
  let lessonId = '';
  let lessonCode = '';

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
    const videoGroup = body.find((group) => group.mode === 'video');
    const threeGroup = body.find((group) => group.mode === '3d');
    videoGroupId = videoGroup?.id ?? '';
    videoGroupCode = videoGroup?.code ?? '';
    threeGroupId = threeGroup?.id ?? '';
    threeGroupCode = threeGroup?.code ?? '';
    const leftover = body.find(
      (group) => group.id !== videoGroupId && group.id !== threeGroupId,
    );
    leftoverGroupId = leftover?.id ?? '';
    leftoverGroupCode = leftover?.code ?? '';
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

  it('creates students in video and 3D groups', async () => {
    const videoStudent = await request(app.getHttpServer())
      .post('/admin/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ groupId: videoGroupId })
      .expect(201);
    videoStudentCode = (videoStudent.body as StudentRow).code;

    const threeStudent = await request(app.getHttpServer())
      .post('/admin/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ groupId: threeGroupId })
      .expect(201);
    threeStudentCode = (threeStudent.body as StudentRow).code;
  });

  it('logs in the video and 3D students', async () => {
    const videoLogin = await request(app.getHttpServer())
      .post('/auth/student/login')
      .send({ groupCode: videoGroupCode, studentCode: videoStudentCode })
      .expect(201);
    videoToken = (videoLogin.body as { token: string }).token;

    const threeLogin = await request(app.getHttpServer())
      .post('/auth/student/login')
      .send({ groupCode: threeGroupCode, studentCode: threeStudentCode })
      .expect(201);
    threeToken = (threeLogin.body as { token: string }).token;
  });

  it('publishes one shared lesson to both groups', async () => {
    const existing = await request(app.getHttpServer())
      .get('/admin/lessons')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    for (const lesson of existing.body as LessonRow[]) {
      await request(app.getHttpServer())
        .delete(`/admin/lessons/${lesson.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    }

    const res = await request(app.getHttpServer())
      .post('/admin/lessons')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'الهرم: المساحة والحجم',
        explanation: 'شرح الهرم',
        formulas: 'الحجم = ⅓ × مساحة القاعدة × الارتفاع',
        examples: 'الضلع ٦ والارتفاع ٤',
        youtubeUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
        solids: [
          {
            shapeId: 'squarePyramid',
            caption: 'هرم رباعي منتظم',
            params: { side: 6, height: 4 },
          },
        ],
        groupIds: [videoGroupId, threeGroupId],
        status: 'published',
      })
      .expect(201);
    const body = res.body as LessonRow;
    lessonId = body.id;
    lessonCode = body.code;
    expect(body.code).toMatch(/^L-/);
    expect(body.status).toBe('published');
  });

  it('shows the assigned lesson on the student home', async () => {
    const res = await request(app.getHttpServer())
      .get('/student/lessons')
      .set('Authorization', `Bearer ${videoToken}`)
      .expect(200);
    const body = res.body as StudentHome;
    expect(body.total).toBe(1);
    expect(body.items[0].title).toBe('الهرم: المساحة والحجم');
    expect(body.items[0].status).toBe('not_started');
    expect(JSON.stringify(body)).not.toMatch(
      /"(mode|capacity|video|3d|high|low)"/,
    );
  });

  it('returns only the video for a video group', async () => {
    const res = await request(app.getHttpServer())
      .get(`/student/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${videoToken}`)
      .expect(200);
    const body = res.body as StudentLesson;
    expect(body.media.type).toBe('video');
    expect(body.media.youtubeId).toBe('abcdefghijk');
    expect(body.media.solids).toBeUndefined();
    expect(JSON.stringify(body)).not.toMatch(/squarePyramid|"3d"|capacity/);
  });

  it('returns only the lesson solids for a 3D group', async () => {
    const res = await request(app.getHttpServer())
      .get(`/student/lessons/${lessonCode}`)
      .set('Authorization', `Bearer ${threeToken}`)
      .expect(200);
    const body = res.body as StudentLesson;
    expect(body.media.type).toBe('3d');
    expect(body.media.solids).toHaveLength(1);
    expect(body.media.youtubeUrl).toBeUndefined();
    expect(body.media.youtubeId).toBeUndefined();
    expect(JSON.stringify(body)).not.toMatch(/youtube|video|capacity/);
  });

  it('marks the opened lesson as in progress', async () => {
    const res = await request(app.getHttpServer())
      .get('/student/lessons')
      .set('Authorization', `Bearer ${videoToken}`)
      .expect(200);
    const body = res.body as StudentHome;
    expect(body.items[0].status).toBe('in_progress');
  });

  it('rejects a lesson that is not assigned to the student group', async () => {
    const leftoverStudent = await request(app.getHttpServer())
      .post('/admin/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ groupId: leftoverGroupId })
      .expect(201);
    leftoverStudentCode = (leftoverStudent.body as StudentRow).code;

    const leftoverLogin = await request(app.getHttpServer())
      .post('/auth/student/login')
      .send({
        groupCode: leftoverGroupCode,
        studentCode: leftoverStudentCode,
      })
      .expect(201);
    const leftoverToken = (leftoverLogin.body as { token: string }).token;

    const home = await request(app.getHttpServer())
      .get('/student/lessons')
      .set('Authorization', `Bearer ${leftoverToken}`)
      .expect(200);
    expect((home.body as StudentHome).total).toBe(0);

    await request(app.getHttpServer())
      .get(`/student/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${leftoverToken}`)
      .expect(403);
  });
});
