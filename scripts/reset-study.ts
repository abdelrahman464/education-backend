import { randomInt } from 'crypto';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import * as argon2 from 'argon2';
import mongoose from 'mongoose';
import { STUDY_LESSONS } from '../src/seed/study-content';
import {
  attachmentFromMedia,
  copyStudyQuizAssets,
  STUDY_MEDIA,
} from '../src/seed/study-media';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STUDENTS_PER_GROUP = 20;
const GROUPS = [
  { name: 'مرتفعة · فيديو', capacity: 'high', mode: 'video' },
  { name: 'مرتفعة · مجسمات', capacity: 'high', mode: '3d' },
  { name: 'منخفضة · فيديو', capacity: 'low', mode: 'video' },
  { name: 'منخفضة · مجسمات', capacity: 'low', mode: '3d' },
];

function loadEnv() {
  const text = readFileSync(resolve(__dirname, '../.env'), 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index === -1) continue;
    const key = trimmed.slice(0, index);
    const value = trimmed.slice(index + 1);
    if (!process.env[key]) process.env[key] = value;
  }
}

function randomCode(length: number) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}

async function uniqueCode(
  collection: mongoose.mongo.Collection,
  prefix: string,
  length: number,
) {
  for (let i = 0; i < 40; i += 1) {
    const code = `${prefix}${randomCode(length)}`;
    const exists = await collection.findOne({ code });
    if (!exists) return code;
  }
  throw new Error(`Could not generate unique ${prefix} code`);
}

async function main() {
  loadEnv();
  await mongoose.connect(
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/education_comparison',
  );
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('تعذر الاتصال بقاعدة البيانات');
  }

  const collections = await db.listCollections().toArray();
  for (const collection of collections) {
    if (collection.name === 'admins') {
      continue;
    }
    await db.collection(collection.name).deleteMany({});
  }

  const admins = db.collection('admins');
  if ((await admins.countDocuments()) === 0) {
    await admins.insertOne({
      email: (process.env.ADMIN_EMAIL || 'admin@school.local').toLowerCase(),
      passwordHash: await argon2.hash(
        process.env.ADMIN_PASSWORD || 'ChangeMe123!',
      ),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  const groupsCol = db.collection('groups');
  const groups: Array<{
    _id: mongoose.mongo.ObjectId;
    name: string;
    capacity: string;
    mode: string;
  }> = [];
  for (const item of GROUPS) {
    const inserted = await groupsCol.insertOne({
      ...item,
      code: await uniqueCode(groupsCol, 'G-', 4),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    groups.push({ ...item, _id: inserted.insertedId });
  }

  copyStudyQuizAssets();
  const lessonsCol = db.collection('lessons');
  const questionsCol = db.collection('questions');
  const lessonSummaries: Array<{
    title: string;
    code: string;
    questions: number;
    solids: string[];
  }> = [];
  for (const lesson of STUDY_LESSONS) {
    if (lesson.questions.length !== 20) {
      throw new Error(`${lesson.title} يجب أن يحتوي على 20 سؤالًا`);
    }
    const inserted = await lessonsCol.insertOne({
      code: await uniqueCode(lessonsCol, 'L-', 4),
      title: lesson.title,
      explanation: lesson.explanation,
      formulas: lesson.formulas,
      examples: lesson.examples,
      youtubeUrl: '',
      solids: lesson.solids.map((solid) => ({ ...solid, glbPath: '' })),
      groupIds: groups.map((group) => group._id),
      order: lesson.order,
      status: 'published',
      setIds: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await questionsCol.insertMany(
      lesson.questions.map((question, index) => ({
        ...question,
        lessonId: inserted.insertedId,
        order: index + 1,
        imagePath: '',
        promptAttachment: attachmentFromMedia(
          STUDY_MEDIA[lesson.title]?.[index],
        ),
        optionAttachments: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    );
    const saved = await lessonsCol.findOne({ _id: inserted.insertedId });
    lessonSummaries.push({
      title: lesson.title,
      code: String(saved?.code ?? ''),
      questions: lesson.questions.length,
      solids: lesson.solids.map((solid) => solid.shapeId),
    });
  }

  const studentsCol = db.collection('students');
  const groupSummaries: Array<{
    name: string;
    code: string;
    students: number;
    sampleStudent: string;
  }> = [];
  for (const group of groups) {
    const codes: string[] = [];
    for (let i = 0; i < STUDENTS_PER_GROUP; i += 1) {
      const code = await uniqueCode(studentsCol, 'ST-', 4);
      await studentsCol.insertOne({
        code,
        groupId: group._id,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      codes.push(code);
    }
    const saved = await groupsCol.findOne({ _id: group._id });
    groupSummaries.push({
      name: group.name,
      code: String(saved?.code ?? ''),
      students: codes.length,
      sampleStudent: codes[0],
    });
  }

  console.log(
    JSON.stringify(
      {
        groups: groupSummaries,
        lessons: lessonSummaries,
        students: await studentsCol.countDocuments(),
        questions: await questionsCol.countDocuments(),
        progress: await db.collection('progresses').countDocuments(),
        attempts: await db.collection('attempts').countDocuments(),
        usage: await db.collection('usages').countDocuments(),
      },
      null,
      2,
    ),
  );
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
