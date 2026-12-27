import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type Bucket = { count: number; resetAt: number };

@Injectable()
export class LoginRateLimitService {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly config: ConfigService) {}

  assertAllowed(studentCode: string): void {
    const bucket = this.buckets.get(studentCode);
    if (!bucket) {
      return;
    }
    if (Date.now() > bucket.resetAt) {
      this.buckets.delete(studentCode);
      return;
    }
    const max = Number(this.config.get('LOGIN_MAX_ATTEMPTS') ?? 8);
    if (bucket.count >= max) {
      throw new HttpException(
        'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  recordFailure(studentCode: string): void {
    const windowMs = Number(this.config.get('LOGIN_WINDOW_MS') ?? 600000);
    const now = Date.now();
    const current = this.buckets.get(studentCode);
    if (!current || now > current.resetAt) {
      this.buckets.set(studentCode, { count: 1, resetAt: now + windowMs });
      return;
    }
    current.count += 1;
  }

  reset(studentCode: string): void {
    this.buckets.delete(studentCode);
  }
}
