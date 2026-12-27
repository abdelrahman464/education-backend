import { randomInt } from 'crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}

export function generateGroupCode(): string {
  return `G-${randomCode(4)}`;
}

export function generateStudentCode(): string {
  return `ST-${randomCode(4)}`;
}

export function generateLessonCode(): string {
  return `L-${randomCode(4)}`;
}

export function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

export function isGroupCode(value: string): boolean {
  return /^G-[A-Z0-9]{4}$/.test(normalizeCode(value));
}

export function isStudentCode(value: string): boolean {
  return /^ST-[A-Z0-9]{4}$/.test(normalizeCode(value));
}

export function isLessonCode(value: string): boolean {
  return /^L-[A-Z0-9]{4}$/.test(normalizeCode(value));
}
