import {
  generateGroupCode,
  generateLessonCode,
  generateStudentCode,
  isGroupCode,
  isLessonCode,
  isStudentCode,
  normalizeCode,
} from './codes';

describe('codes', () => {
  it('generates non-sequential group and student codes', () => {
    const groups = new Set(
      Array.from({ length: 40 }, () => generateGroupCode()),
    );
    const students = new Set(
      Array.from({ length: 40 }, () => generateStudentCode()),
    );
    const lessons = new Set(
      Array.from({ length: 40 }, () => generateLessonCode()),
    );
    expect(groups.size).toBeGreaterThan(30);
    expect(students.size).toBeGreaterThan(30);
    expect(lessons.size).toBeGreaterThan(30);
    for (const code of groups) {
      expect(isGroupCode(code)).toBe(true);
    }
    for (const code of students) {
      expect(isStudentCode(code)).toBe(true);
    }
    for (const code of lessons) {
      expect(isLessonCode(code)).toBe(true);
    }
  });

  it('normalizes codes', () => {
    expect(normalizeCode(' st-4f9q ')).toBe('ST-4F9Q');
  });
});
