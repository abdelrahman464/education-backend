import * as os from 'os';
import mongoose from 'mongoose';

describe('mongo', () => {
  it('connects', async () => {
    await mongoose.connect(
      'mongodb://127.0.0.1:27017/education_comparison_test',
      {
        serverSelectionTimeoutMS: 4000,
        runtimeAdapters: { os },
      },
    );
    await mongoose.disconnect();
  });
});
