import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoginRateLimitService } from './login-rate-limit.service';

describe('LoginRateLimitService', () => {
  const config = {
    get: (key: string) =>
      key === 'LOGIN_MAX_ATTEMPTS'
        ? 3
        : key === 'LOGIN_WINDOW_MS'
          ? 60000
          : undefined,
  } as ConfigService;

  it('limits by student code', () => {
    const service = new LoginRateLimitService(config);
    service.recordFailure('ST-AAAA');
    service.recordFailure('ST-AAAA');
    service.recordFailure('ST-AAAA');
    expect(() => service.assertAllowed('ST-AAAA')).toThrow(HttpException);
    expect(() => service.assertAllowed('ST-BBBB')).not.toThrow();
  });

  it('resets after a successful login', () => {
    const service = new LoginRateLimitService(config);
    service.recordFailure('ST-AAAA');
    service.recordFailure('ST-AAAA');
    service.recordFailure('ST-AAAA');
    service.reset('ST-AAAA');
    expect(() => service.assertAllowed('ST-AAAA')).not.toThrow();
  });
});
