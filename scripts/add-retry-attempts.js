const { readFileSync } = require("fs");
const { resolve } = require("path");
const mongoose = require("mongoose");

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

function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

function chance(rand, probability) {
  return rand() < probability;
}

function cloneItems(items) {
  return items.map((item) => ({
    questionId: item.questionId,
    prompt: item.prompt,
    options: item.options,
    correctIndex: item.correctIndex,
    chosenIndex: item.chosenIndex,
    imagePath: item.imagePath || "",
    promptAttachment: item.promptAttachment || {},
    optionAttachments: item.optionAttachments || [],
  }));
}

function weakenItems(items, rand, flips) {
  const next = cloneItems(items);
  const correct = next
    .map((item, index) => (item.chosenIndex === item.correctIndex ? index : -1))
    .filter((index) => index >= 0);
  for (let i = correct.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [correct[i], correct[j]] = [correct[j], correct[i]];
  }
  const count = Math.min(correct.length, Math.max(1, flips));
  for (let i = 0; i < count; i += 1) {
    const item = next[correct[i]];
    const wrong = item.options
      .map((_, index) => index)
      .filter((index) => index !== item.correctIndex);
    item.chosenIndex = wrong[Math.floor(rand() * wrong.length)];
  }
  return next;
}

function scoreOf(items) {
  return items.filter((item) => item.chosenIndex === item.correctIndex).length;
}

async function main() {
  loadEnv();
  await mongoose.connect(
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/education_comparison",
  );
  const db = mongoose.connection.db;
  if (!db) throw new Error("تعذر الاتصال بقاعدة البيانات");

  const groups = await db.collection("groups").find().toArray();
  const students = await db.collection("students").find().toArray();
  const lessons = await db.collection("lessons").find().sort({ order: 1 }).toArray();
  const attempts = await db.collection("attempts").find().toArray();
  const histories = db.collection("attempthistories");

  await db.collection("attempts").updateMany(
    { attemptNumber: { $exists: false } },
    { $set: { attemptNumber: 1 } },
  );

  const existingRetries = await db.collection("attempts").countDocuments({
    attemptNumber: { $gt: 1 },
  });
  if (existingRetries > 0) {
    console.log(
      JSON.stringify({
        skipped: true,
        reason: "retry attempts already exist",
        retries: existingRetries,
      }),
    );
    await mongoose.disconnect();
    return;
  }

  const groupMap = new Map(groups.map((group) => [String(group._id), group]));
  const studentsByGroup = new Map();
  for (const student of students) {
    const key = String(student.groupId);
    if (!studentsByGroup.has(key)) studentsByGroup.set(key, []);
    studentsByGroup.get(key).push(student);
  }

  const attemptMap = new Map(
    attempts.map((attempt) => [
      `${String(attempt.studentId)}:${String(attempt.lessonId)}`,
      attempt,
    ]),
  );

  const historyRows = [];
  const usageRows = [];
  const attemptUpdates = [];
  const selected = [];

  for (const [groupId, groupStudents] of studentsByGroup.entries()) {
    const group = groupMap.get(groupId);
    groupStudents.sort((a, b) => a.code.localeCompare(b.code));
    const retryCount = group.capacity === "low" ? 7 : 5;
    const ranked = groupStudents
      .map((student) => ({
        student,
        rand: mulberry32(hashString(`retry:${group.code}:${student.code}`)),
      }))
      .sort(
        (left, right) =>
          hashString(`pick:${left.student.code}`) -
          hashString(`pick:${right.student.code}`),
      );
    const chosen = ranked.slice(0, retryCount);

    for (const { student, rand } of chosen) {
      const lessonCount = chance(rand, 0.35) ? 2 : 1;
      const lessonOrder = [...lessons].sort(() => rand() - 0.5).slice(0, lessonCount);
      for (const lesson of lessonOrder) {
        const attempt = attemptMap.get(`${String(student._id)}:${String(lesson._id)}`);
        if (!attempt) continue;
        const retries = chance(rand, group.capacity === "low" ? 0.28 : 0.16) ? 2 : 1;
        const currentScore = attempt.score;
        let previousItems = cloneItems(attempt.items);
        for (let attemptNumber = 1; attemptNumber <= retries; attemptNumber += 1) {
          const flips = randInt(rand, 2, 5) + (retries - attemptNumber);
          previousItems = weakenItems(previousItems, rand, flips);
          const previousScore = Math.min(scoreOf(previousItems), Math.max(0, currentScore - 1));
          if (scoreOf(previousItems) > previousScore) {
            previousItems = weakenItems(previousItems, rand, 1);
          }
          const submittedAt = new Date(
            new Date(attempt.createdAt).getTime() -
              (retries - attemptNumber + 1) * randInt(rand, 18, 40) * 60 * 60 * 1000,
          );
          historyRows.push({
            studentId: student._id,
            lessonId: lesson._id,
            items: previousItems,
            score: scoreOf(previousItems),
            total: attempt.total,
            attemptNumber,
            createdAt: submittedAt,
            updatedAt: submittedAt,
          });
          const openedAt = new Date(submittedAt.getTime() - randInt(rand, 12, 28) * 60 * 1000);
          const durationSec = randInt(rand, 9 * 60, 22 * 60);
          usageRows.push({
            studentId: student._id,
            lessonId: lesson._id,
            openedAt,
            lastSeenAt: new Date(openedAt.getTime() + durationSec * 1000),
            durationSec,
            completed: true,
            error: "",
            createdAt: openedAt,
            updatedAt: new Date(openedAt.getTime() + durationSec * 1000),
          });
        }
        attemptUpdates.push({
          updateOne: {
            filter: { _id: attempt._id },
            update: { $set: { attemptNumber: retries + 1 } },
          },
        });
        selected.push({
          studentCode: student.code,
          group: group.name,
          lesson: lesson.title,
          attempts: retries + 1,
          firstScore: historyRows[historyRows.length - retries].score,
          finalScore: currentScore,
        });
      }
    }
  }

  if (historyRows.length) await histories.insertMany(historyRows);
  if (usageRows.length) await db.collection("usages").insertMany(usageRows);
  if (attemptUpdates.length) await db.collection("attempts").bulkWrite(attemptUpdates);

  const retryAttempts = await db.collection("attempts").countDocuments({
    attemptNumber: { $gt: 1 },
  });
  console.log(
    JSON.stringify(
      {
        studentsWithRetries: new Set(selected.map((row) => row.studentCode)).size,
        retriedLessons: selected.length,
        historyRows: historyRows.length,
        extraSessions: usageRows.length,
        retryAttempts,
        sample: selected.slice(0, 8),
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
