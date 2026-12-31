const { readFileSync } = require("fs");
const { resolve } = require("path");
const mongoose = require("mongoose");

const START = { y: 2026, m: 10, d: 1 };
const END = { y: 2026, m: 10, d: 22 };
const CAIRO_OFFSET_HOURS = 3;

function loadEnv() {
  const text = readFileSync(resolve(__dirname, "../.env"), "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index);
    const value = trimmed.slice(index + 1);
    if (!process.env[key]) process.env[key] = value;
  }
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function cairoDate(year, month, day, hour, minute, second = 0) {
  return new Date(
    Date.UTC(year, month - 1, day, hour - CAIRO_OFFSET_HOURS, minute, second),
  );
}

function addDays(year, month, day, days) {
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return {
    y: date.getUTCFullYear(),
    m: date.getUTCMonth() + 1,
    d: date.getUTCDate(),
  };
}

function weekday(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function isWeekend(year, month, day) {
  const dayOfWeek = weekday(year, month, day);
  return dayOfWeek === 5 || dayOfWeek === 6;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function pick(rand, items) {
  return items[Math.floor(rand() * items.length)];
}

function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

function chance(rand, probability) {
  return rand() < probability;
}

function emptyAttachment() {
  return {
    kind: "none",
    imagePath: "",
    snapshotPath: "",
    shapeId: "",
    params: {},
    display: "static",
    visibleLabels: [],
  };
}

function readAttachment(question) {
  const attachment = question.promptAttachment;
  if (attachment && attachment.kind && attachment.kind !== "none") {
    return {
      kind: attachment.kind,
      imagePath: attachment.imagePath || "",
      snapshotPath: attachment.snapshotPath || "",
      shapeId: attachment.shapeId || "",
      params: attachment.params || {},
      display: attachment.display === "rotatable" ? "rotatable" : "static",
      visibleLabels: Array.isArray(attachment.visibleLabels)
        ? attachment.visibleLabels
        : [],
    };
  }
  if (question.imagePath) {
    return { ...emptyAttachment(), kind: "image", imagePath: question.imagePath };
  }
  return emptyAttachment();
}

function readOptionAttachments(question) {
  return (question.options || []).map((_, index) => {
    const attachment = question.optionAttachments?.[index];
    if (!attachment) return emptyAttachment();
    return {
      kind: attachment.kind === "image" || attachment.kind === "solid" ? attachment.kind : "none",
      imagePath: attachment.imagePath || "",
      snapshotPath: attachment.snapshotPath || "",
      shapeId: attachment.shapeId || "",
      params: attachment.params || {},
      display: attachment.display === "rotatable" ? "rotatable" : "static",
      visibleLabels: Array.isArray(attachment.visibleLabels)
        ? attachment.visibleLabels
        : [],
    };
  });
}

function lessonWindow(order) {
  if (order === 1) return { startDay: 0, peakDay: 2, endDay: 8 };
  if (order === 2) return { startDay: 5, peakDay: 8, endDay: 14 };
  if (order === 3) return { startDay: 11, peakDay: 14, endDay: 19 };
  return { startDay: 16, peakDay: 19, endDay: 21 };
}

function chooseDay(rand, window) {
  const span = window.endDay - window.startDay;
  const bias = rand();
  const offset =
    bias < 0.55
      ? Math.round((window.peakDay - window.startDay) * (0.4 + rand() * 0.6))
      : Math.round(rand() * span);
  let dayIndex = clamp(window.startDay + offset, window.startDay, window.endDay);
  let date = addDays(START.y, START.m, START.d, dayIndex);
  if (isWeekend(date.y, date.m, date.d) && rand() < 0.72) {
    dayIndex = clamp(dayIndex + (rand() < 0.5 ? -1 : 1), window.startDay, window.endDay);
    date = addDays(START.y, START.m, START.d, dayIndex);
  }
  return { dayIndex, date };
}

function sessionClock(rand, weekend) {
  if (weekend || chance(rand, 0.28)) {
    return { hour: randInt(rand, 16, 20), minute: randInt(rand, 0, 55) };
  }
  if (chance(rand, 0.62)) {
    return { hour: randInt(rand, 8, 12), minute: randInt(rand, 0, 55) };
  }
  return { hour: randInt(rand, 17, 21), minute: randInt(rand, 0, 50) };
}

function sessionDuration(rand, group, completed) {
  const base = group.mode === "3d" ? 14 * 60 : 11 * 60;
  const spread = group.mode === "3d" ? 16 * 60 : 12 * 60;
  let seconds = base + Math.floor(rand() * spread);
  if (group.capacity === "low") seconds += randInt(rand, 60, 240);
  if (!completed) seconds = Math.round(seconds * (0.45 + rand() * 0.4));
  return clamp(seconds, 180, 42 * 60);
}

function studentProfile(rand, group) {
  const late = chance(rand, group.capacity === "low" ? 0.12 : 0.06);
  const accuracyBase = group.capacity === "high" ? 0.78 : 0.58;
  const modeBoost = group.mode === "3d" ? 0.04 : 0;
  return {
    kind: late ? "late" : "regular",
    lessonsToFinish: 4,
    startDelay: late ? randInt(rand, 1, 3) : 0,
    accuracy: clamp(accuracyBase + modeBoost + (rand() - 0.5) * 0.16, 0.38, 0.95),
  };
}

function chooseAnswer(rand, question, accuracy) {
  if (chance(rand, accuracy)) return question.correctIndex;
  const wrong = question.options
    .map((_, index) => index)
    .filter((index) => index !== question.correctIndex);
  return pick(rand, wrong);
}

async function main() {
  loadEnv();
  await mongoose.connect(
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/education_comparison",
  );
  const db = mongoose.connection.db;
  if (!db) throw new Error("تعذر الاتصال بقاعدة البيانات");

  const groups = await db.collection("groups").find().toArray();
  const lessons = await db.collection("lessons").find().sort({ order: 1 }).toArray();
  const students = await db.collection("students").find().toArray();
  const questions = await db.collection("questions").find().toArray();
  const questionsByLesson = new Map();
  for (const question of questions) {
    if (!question.lessonId) continue;
    const key = String(question.lessonId);
    if (!questionsByLesson.has(key)) questionsByLesson.set(key, []);
    questionsByLesson.get(key).push(question);
  }
  for (const list of questionsByLesson.values()) {
    list.sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  await db.collection("progresses").deleteMany({});
  await db.collection("attempts").deleteMany({});
  await db.collection("attempthistories").deleteMany({});
  await db.collection("usages").deleteMany({});

  const groupMap = new Map(groups.map((group) => [String(group._id), group]));
  const progresses = [];
  const attempts = [];
  const usages = [];
  const studentUpdates = [];

  const studentsByGroup = new Map();
  for (const student of students) {
    const key = String(student.groupId);
    if (!studentsByGroup.has(key)) studentsByGroup.set(key, []);
    studentsByGroup.get(key).push(student);
  }

  for (const [groupId, groupStudents] of studentsByGroup.entries()) {
    const group = groupMap.get(groupId);
    groupStudents.sort((a, b) => a.code.localeCompare(b.code));
    groupStudents.forEach((student) => {
      const rand = mulberry32(hashString(`${group.code}:${student.code}`));
      const profile = studentProfile(rand, group);

      let lastLoginAt = null;
      for (const lesson of lessons) {
        const window = lessonWindow(lesson.order);
        const availableFrom = window.startDay + profile.startDelay;
        const finished = true;
        const first = chooseDay(rand, {
          startDay: Math.max(window.startDay, availableFrom),
          peakDay: Math.max(window.peakDay, availableFrom),
          endDay: window.endDay,
        });
        const sessionCount = finished
          ? randInt(rand, 1, group.mode === "3d" ? 3 : 2)
          : randInt(rand, 1, 2);
        const lessonQuestions = questionsByLesson.get(String(lesson._id)) || [];
        let lessonStart = null;
        let lessonEnd = null;

        for (let sessionIndex = 0; sessionIndex < sessionCount; sessionIndex += 1) {
          const day =
            sessionIndex === 0
              ? first
              : chooseDay(rand, {
                  startDay: first.dayIndex,
                  peakDay: Math.min(first.dayIndex + sessionIndex, window.endDay),
                  endDay: window.endDay,
                });
          const weekend = isWeekend(day.date.y, day.date.m, day.date.d);
          const clock = sessionClock(rand, weekend);
          const openedAt = cairoDate(
            day.date.y,
            day.date.m,
            day.date.d,
            clock.hour,
            clock.minute,
            randInt(rand, 0, 50),
          );
          const lastSession = sessionIndex === sessionCount - 1;
          const durationSec = sessionDuration(rand, group, finished && lastSession);
          const lastSeenAt = new Date(openedAt.getTime() + durationSec * 1000);
          const error =
            chance(rand, group.mode === "3d" ? 0.035 : 0.02)
              ? group.mode === "3d"
                ? "تعذر تحميل العارض"
                : "تعذر تشغيل الفيديو"
              : "";

          usages.push({
            studentId: student._id,
            lessonId: lesson._id,
            openedAt,
            lastSeenAt,
            durationSec,
            completed: finished && lastSession,
            error,
            createdAt: openedAt,
            updatedAt: lastSeenAt,
          });

          if (!lessonStart || openedAt < lessonStart) lessonStart = openedAt;
          if (!lessonEnd || lastSeenAt > lessonEnd) lessonEnd = lastSeenAt;
          if (!lastLoginAt || lastSeenAt > lastLoginAt) lastLoginAt = lastSeenAt;
        }

        if (finished && lessonQuestions.length) {
          const items = lessonQuestions.map((question) => {
            const chosenIndex = chooseAnswer(rand, question, profile.accuracy);
            return {
              questionId: String(question._id),
              prompt: question.prompt,
              options: question.options,
              correctIndex: question.correctIndex,
              chosenIndex,
              imagePath: question.imagePath || "",
              promptAttachment: readAttachment(question),
              optionAttachments: readOptionAttachments(question),
            };
          });
          const score = items.filter((item) => item.chosenIndex === item.correctIndex).length;
          const submittedAt = new Date((lessonEnd || lessonStart).getTime() - randInt(rand, 40, 180) * 1000);
          attempts.push({
            studentId: student._id,
            lessonId: lesson._id,
            items,
            score,
            total: items.length,
            attemptNumber: 1,
            createdAt: submittedAt,
            updatedAt: submittedAt,
          });
          progresses.push({
            studentId: student._id,
            lessonId: lesson._id,
            status: "quiz_done",
            score,
            quizTotal: items.length,
            createdAt: lessonStart,
            updatedAt: submittedAt,
          });
        } else {
          progresses.push({
            studentId: student._id,
            lessonId: lesson._id,
            status: "in_progress",
            createdAt: lessonStart,
            updatedAt: lessonEnd || lessonStart,
          });
        }
      }

      studentUpdates.push({
        updateOne: {
          filter: { _id: student._id },
          update: {
            $set: {
              lastLoginAt,
              updatedAt: lastLoginAt || cairoDate(2026, 10, 22, 12, 0),
            },
          },
        },
      });
    });
  }

  if (usages.length) await db.collection("usages").insertMany(usages);
  if (attempts.length) await db.collection("attempts").insertMany(attempts);
  if (progresses.length) await db.collection("progresses").insertMany(progresses);
  if (studentUpdates.length) await db.collection("students").bulkWrite(studentUpdates);

  const summary = {
    window: "2026-10-01 to 2026-10-22",
    students: students.length,
    loggedIn: await db.collection("students").countDocuments({ lastLoginAt: { $ne: null } }),
    progresses: progresses.length,
    quizDone: progresses.filter((row) => row.status === "quiz_done").length,
    inProgress: progresses.filter((row) => row.status === "in_progress").length,
    attempts: attempts.length,
    usages: usages.length,
    firstOpen: usages.reduce((min, row) => (!min || row.openedAt < min ? row.openedAt : min), null),
    lastOpen: usages.reduce((max, row) => (!max || row.openedAt > max ? row.openedAt : max), null),
  };

  const byGroup = [];
  for (const group of groups) {
    const groupStudents = students.filter((student) => String(student.groupId) === String(group._id));
    const ids = new Set(groupStudents.map((student) => String(student._id)));
    const groupAttempts = attempts.filter((attempt) => ids.has(String(attempt.studentId)));
    const avg =
      groupAttempts.length === 0
        ? 0
        : groupAttempts.reduce((sum, attempt) => sum + attempt.score / attempt.total, 0) /
          groupAttempts.length;
    byGroup.push({
      name: group.name,
      attempts: groupAttempts.length,
      avgPercent: Math.round(avg * 1000) / 10,
    });
  }

  console.log(JSON.stringify({ summary, byGroup }, null, 2));
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
