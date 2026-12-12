import { of, lastValueFrom } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor';

function contextFor(body: Record<string, unknown>) {
  const request = {
    method: 'POST',
    url: '/api/v1/auth/verify-pin',
    user: { id: 'user-1' },
    ip: '203.0.113.5',
    headers: { 'user-agent': 'jest' },
    body,
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('AuditInterceptor (what the audit log stores)', () => {
  it('never stores passwords, PINs or tokens from the request body', async () => {
    const audit = {
      log: jest.fn<Promise<void>, [{ newValue?: unknown }]>(() =>
        Promise.resolve(),
      ),
    };
    const interceptor = new AuditInterceptor(audit as never);
    const body = {
      pin: '123456',
      password: 'Secret-Pass1',
      accessToken: 'eyJ...',
      note: 'kept',
    };

    await lastValueFrom(
      interceptor.intercept(contextFor(body), { handle: () => of({ ok: true }) }),
    );

    expect(audit.log).toHaveBeenCalledTimes(1);
    const entry = audit.log.mock.calls[0][0];
    expect(entry.newValue).toEqual({ note: 'kept' });
    expect(body.pin).toBe('123456'); // the request itself is not modified
  });
});
