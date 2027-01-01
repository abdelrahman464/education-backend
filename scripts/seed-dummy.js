const { randomInt } = require('crypto');
const { readFileSync } = require('fs');
const { resolve } = require('path');
const argon2 = require('argon2');
const mongoose = require('mongoose');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STUDENTS_PER_GROUP = 20;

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

function randomCode(length) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}

async function uniqueCode(collection, prefix, length) {
  for (let i = 0; i < 40; i += 1) {
    const code = `${prefix}${randomCode(length)}`;
    const exists = await collection.findOne({ code });
    if (!exists) return code;
  }
  throw new Error(`Could not generate unique ${prefix} code`);
}

async function ensureBase(db) {
  const admins = db.collection('admins');
  if ((await admins.countDocuments()) === 0) {
    await admins.insertOne({
      email: (process.env.ADMIN_EMAIL || 'admin@school.local').toLowerCase(),
      passwordHash: await argon2.hash(process.env.ADMIN_PASSWORD || 'ChangeMe123!'),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  const groupsCol = db.collection('groups');
  if ((await groupsCol.countDocuments()) === 0) {
    const seeds = [
      { name: 'مرتفعة · فيديو', capacity: 'high', mode: 'video' },
      { name: 'مرتفعة · مجسمات', capacity: 'high', mode: '3d' },
      { name: 'منخفضة · فيديو', capacity: 'low', mode: 'video' },
      { name: 'منخفضة · مجسمات', capacity: 'low', mode: '3d' },
    ];
    for (const item of seeds) {
      await groupsCol.insertOne({
        ...item,
        code: await uniqueCode(groupsCol, 'G-', 4),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  const groups = await groupsCol.find().toArray();
  const lessons = db.collection('lessons');
  let lesson = await lessons.findOne({ title: 'الهرم: المساحة والحجم' });
  if (!lesson) {
    const inserted = await lessons.insertOne({
      code: await uniqueCode(lessons, 'L-', 4),
      title: 'الهرم: المساحة والحجم',
      explanation:
        'الهرم الرباعي المنتظم قاعدته مربع، ورأسه يقع فوق مركز القاعدة، وأوجهه الجانبية مثلثات متطابقة.',
      formulas:
        'المساحة الجانبية = ½ × محيط القاعدة × الارتفاع الجانبي\nالمساحة الكلية = الجانبية + مساحة القاعدة\nالحجم = ⅓ × مساحة القاعدة × الارتفاع',
      examples: 'هرم رباعي منتظم طول ضلع قاعدته ٦ سم وارتفاعه ٤ سم. حجمه = ٤٨ سم³.',
      youtubeUrl: '',
      solids: [
        {
          shapeId: 'squarePyramid',
          caption: 'هرم رباعي منتظم',
          params: { side: 6, height: 4 },
          glbPath: '',
        },
      ],
      groupIds: groups.map((group) => group._id),
      order: 1,
      status: 'published',
      setIds: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    lesson = await lessons.findOne({ _id: inserted.insertedId });
  }

  const questions = db.collection('questions');
  if ((await questions.countDocuments({ lessonId: lesson._id })) === 0) {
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
    await questions.insertMany(
      items.map((item, index) => ({
        ...item,
        lessonId: lesson._id,
        order: index + 1,
        imagePath: '',
        promptAttachment: { kind: 'none' },
        optionAttachments: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    );
  }

  return { groups, lesson };
}

async function ensureStudents(db, groups) {
  const students = db.collection('students');
  for (const group of groups) {
    const count = await students.countDocuments({ groupId: group._id });
    for (let i = count; i < STUDENTS_PER_GROUP; i += 1) {
      await students.insertOne({
        code: await uniqueCode(students, 'ST-', 4),
        groupId: group._id,
        lastLoginAt: i % 3 === 0 ? new Date(Date.now() - i * 3600000) : undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }
  return students.find().toArray();
}

async function ensureActivity(db, students, lesson) {
  const questions = await db
    .collection('questions')
    .find({ lessonId: lesson._id })
    .sort({ order: 1 })
    .toArray();
  const progress = db.collection('progresses');
  const attempts = db.collection('attempts');
  const usage = db.collection('usages');

  for (let index = 0; index < students.length; index += 1) {
    const student = students[index];
    const bucket = index % 5;
    if (bucket === 0) {
      continue;
    }

    const openedAt = new Date(Date.now() - (index + 1) * 1800000);
    const existingUsage = await usage.findOne({
      studentId: student._id,
      lessonId: lesson._id,
    });
    if (!existingUsage) {
      await usage.insertOne({
        studentId: student._id,
        lessonId: lesson._id,
        openedAt,
        durationSec: 90 + (index % 12) * 35,
        completed: bucket >= 3,
        error: index % 17 === 0 ? 'تعذر تحميل العارض' : '',
        createdAt: openedAt,
        updatedAt: openedAt,
      });
      if (index % 4 === 0) {
        const reopenAt = new Date(openedAt.getTime() + 20 * 60000);
        await usage.insertOne({
          studentId: student._id,
          lessonId: lesson._id,
          openedAt: reopenAt,
          durationSec: 40 + (index % 8) * 15,
          completed: bucket >= 3,
          error: '',
          createdAt: reopenAt,
          updatedAt: reopenAt,
        });
      }
    }

    if (bucket === 1 || bucket === 2) {
      await progress.updateOne(
        { studentId: student._id, lessonId: lesson._id },
        {
          $setOnInsert: {
            studentId: student._id,
            lessonId: lesson._id,
            status: 'in_progress',
            createdAt: openedAt,
            updatedAt: openedAt,
          },
        },
        { upsert: true },
      );
      continue;
    }

    const existingAttempt = await attempts.findOne({
      studentId: student._id,
      lessonId: lesson._id,
    });
    if (existingAttempt) {
      continue;
    }

    const items = questions.map((question, questionIndex) => {
      const chosenIndex =
        (index + questionIndex) % 4 === 0
          ? (question.correctIndex + 1) % question.options.length
          : question.correctIndex;
      return {
        questionId: String(question._id),
        prompt: question.prompt,
        options: question.options,
        correctIndex: question.correctIndex,
        chosenIndex,
        imagePath: '',
        promptAttachment: { kind: 'none' },
        optionAttachments: [],
      };
    });
    const score = items.filter((item) => item.chosenIndex === item.correctIndex).length;
    await attempts.insertOne({
      studentId: student._id,
      lessonId: lesson._id,
      items,
      score,
      total: items.length,
      createdAt: openedAt,
      updatedAt: openedAt,
    });
    await progress.updateOne(
      { studentId: student._id, lessonId: lesson._id },
      {
        $set: {
          status: 'quiz_done',
          score,
          quizTotal: items.length,
          updatedAt: openedAt,
        },
        $setOnInsert: {
          studentId: student._id,
          lessonId: lesson._id,
          createdAt: openedAt,
        },
      },
      { upsert: true },
    );
  }
}

async function main() {
  loadEnv();
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/education_comparison');
  const db = mongoose.connection.db;
  const { groups, lesson } = await ensureBase(db);
  const students = await ensureStudents(db, groups);
  await ensureActivity(db, students, lesson);

  const summary = {
    groups: groups.map((group) => ({
      name: group.name,
      code: group.code,
      mode: group.mode,
      students: students.filter((student) => String(student.groupId) === String(group._id)).length,
      sampleStudent: students.find((student) => String(student.groupId) === String(group._id))?.code,
    })),
    lesson: { id: String(lesson._id), code: lesson.code, title: lesson.title },
    students: students.length,
    attempts: await db.collection('attempts').countDocuments(),
    usage: await db.collection('usages').countDocuments(),
  };
  console.log(JSON.stringify(summary, null, 2));
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
