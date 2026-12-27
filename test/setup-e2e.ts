process.env.NODE_ENV = 'test';
process.env.MONGO_URI =
  process.env.MONGO_URI_TEST ??
  'mongodb://127.0.0.1:27017/education_comparison_test';
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAIL = 'admin@school.local';
process.env.ADMIN_PASSWORD = 'ChangeMe123!';
process.env.LOGIN_MAX_ATTEMPTS = '8';
process.env.LOGIN_WINDOW_MS = '600000';
