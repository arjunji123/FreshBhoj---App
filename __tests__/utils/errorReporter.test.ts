import {
  __resetErrorReporterForTests, configureErrorReporter, installErrorReporter, reportError, scrubText, setErrorReporterSource,
} from '../../src/utils/errorReporter';
import { installFetch } from '../helpers/fetchMock';

beforeEach(() => __resetErrorReporterForTests());

describe('scrubText', () => {
  it('removes phones, emails, JWTs, bearer tokens and OTP values', () => {
    const s = scrubText('user +919876543210 / 9876543210 a@b.com Bearer abcdefghijklmnop eyJhbGciOi.eyJzdWIiOiIx.sig1234 otp=123456');
    expect(s).not.toMatch(/9876543210|a@b\.com|abcdefghijklmnop|eyJ|123456/);
  });
});

describe('reportError', () => {
  it('does nothing until configured, and never throws', async () => {
    const { fn } = installFetch(() => ({ status: 200, body: { data: { enabled: true } } }));
    expect(await reportError(new Error('x'))).toBe(false);
    expect(fn).not.toHaveBeenCalled();
  });

  it('posts a scrubbed report with no Authorization header', async () => {
    const { calls } = installFetch(() => ({ status: 200, body: { data: { enabled: true } } }));
    configureErrorReporter('http://api/telemetry/client-error');
    setErrorReporterSource('app-kitchen');
    const err = new Error('failed for +919876543210 with Bearer abcdefghijklmnop');
    expect(await reportError(err, { kind: 'render', fatal: true, screen: 'Orders' })).toBe(true);
    const { init, url } = calls[0];
    expect(url).toBe('http://api/telemetry/client-error');
    expect(init.headers.Authorization).toBeUndefined();
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ source: 'app-kitchen', kind: 'render', fatal: true, screen: 'Orders' });
    expect(JSON.stringify(body)).not.toMatch(/9876543210|abcdefghijklmnop/);
  });

  it('dedupes identical errors, caps at 5 per session, and stops when the server has no DSN', async () => {
    const { fn } = installFetch(() => ({ status: 200, body: { data: { enabled: true } } }));
    configureErrorReporter('http://api/t');
    await reportError(new Error('same'));
    await reportError(new Error('same'));
    for (let i = 0; i < 10; i++) await reportError(new Error(`e${i}`));
    expect(fn).toHaveBeenCalledTimes(5);

    __resetErrorReporterForTests();
    const off = installFetch(() => ({ status: 200, body: { data: { enabled: false } } }));
    configureErrorReporter('http://api/t');
    await reportError(new Error('a'));
    await reportError(new Error('b'));
    expect(off.fn).toHaveBeenCalledTimes(1);
  });

  it('survives network errors', async () => {
    installFetch(() => new Error('offline'));
    configureErrorReporter('http://api/t');
    await expect(reportError(new Error('x'))).resolves.toBe(false);
  });
});

describe('installErrorReporter', () => {
  it('chains the previous global handler', async () => {
    const prev = jest.fn();
    let installed: ((e: unknown, fatal?: boolean) => void) | undefined;
    (globalThis as any).ErrorUtils = { getGlobalHandler: () => prev, setGlobalHandler: (h: any) => { installed = h; } };
    const { fn } = installFetch(() => ({ status: 200, body: { data: { enabled: true } } }));
    installErrorReporter('http://api/');
    const e = new Error('boom');
    installed!(e, true);
    expect(prev).toHaveBeenCalledWith(e, true);
    await new Promise((r) => setTimeout(r, 0));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0]).toBe('http://api/telemetry/client-error');
    delete (globalThis as any).ErrorUtils;
  });
});
