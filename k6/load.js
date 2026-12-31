import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 100,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<500'],
  },
};

const API = __ENV.API_URL || 'http://localhost:3000';
const GROUP = __ENV.GROUP_CODE || 'G-FWVA';
const STUDENTS = (__ENV.STUDENT_CODES || __ENV.STUDENT_CODE || 'ST-T3ZK')
  .split(',')
  .map((code) => code.trim())
  .filter(Boolean);
const LESSON = __ENV.LESSON_ID || '';

export default function () {
  const student = STUDENTS[(__VU - 1) % STUDENTS.length];
  const login = http.post(
    `${API}/auth/student/login`,
    JSON.stringify({ groupCode: GROUP, studentCode: student }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  check(login, { 'login 201': (res) => res.status === 201 });
  const token = login.json('token');
  if (!token || !LESSON) {
    sleep(1);
    return;
  }
  const headers = { Authorization: `Bearer ${token}` };
  const lesson = http.get(`${API}/student/lessons/${LESSON}`, { headers });
  check(lesson, { 'lesson 200': (res) => res.status === 200 });
  const quiz = http.get(`${API}/student/lessons/${LESSON}/quiz`, { headers });
  check(quiz, { 'quiz 200': (res) => res.status === 200 });
  sleep(1);
}
