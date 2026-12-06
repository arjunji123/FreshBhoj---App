import { uploadFileDirect, NETWORK_ERROR, type DirectUploadDeps, type DirectSignResult } from '../../src/utils/directUpload';

class FakeXhr {
  static last: FakeXhr | null = null;
  static plan: { status?: number; body?: unknown; networkError?: boolean; progress?: Array<[number, number]> } = {};
  upload: { onprogress?: (e: any) => void } = {};
  onload?: () => void; onerror?: () => void; ontimeout?: () => void;
  responseText = ''; status = 0; timeout = 0; url = ''; sent: any;
  open(_m: string, url: string) { this.url = url; FakeXhr.last = this; }
  send(form: any) {
    this.sent = form;
    setTimeout(() => {
      for (const [loaded, total] of FakeXhr.plan.progress ?? []) this.upload.onprogress?.({ lengthComputable: true, loaded, total });
      if (FakeXhr.plan.networkError) return this.onerror?.();
      this.status = FakeXhr.plan.status ?? 200;
      this.responseText = JSON.stringify(FakeXhr.plan.body ?? {});
      this.onload?.();
    }, 0);
  }
}
class FakeForm {
  parts: Array<[string, unknown]> = [];
  append(k: string, v: unknown) { this.parts.push([k, v]); }
}

const SIGNED: DirectSignResult = {
  mode: 'direct', uploadUrl: 'https://api.cloudinary.com/v1_1/c/video/upload', apiKey: 'k', publicId: 'root/kitchens/a/reel-video/uuid',
  resourceType: 'video', params: { public_id: 'root/kitchens/a/reel-video/uuid', timestamp: '1', type: 'upload' }, signature: 'sig',
};
const FILE = { uri: 'file:///v.mp4', mimeType: 'video/mp4', name: 'v.mp4', size: 30 * 1024 * 1024 };

function deps(over: Partial<DirectUploadDeps> = {}): DirectUploadDeps & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    sign: jest.fn(async () => { calls.push('sign'); return SIGNED; }),
    confirm: jest.fn(async () => { calls.push('confirm'); return { url: 'https://res.cloudinary.com/x' }; }),
    multipart: jest.fn(async () => { calls.push('multipart'); return { url: 'https://server/x' }; }),
    makeError: (m, s) => Object.assign(new Error(m), { status: s, statusCode: s }),
    ...over,
  };
}

beforeEach(() => {
  (global as any).XMLHttpRequest = FakeXhr;
  (global as any).FormData = FakeForm;
  FakeXhr.last = null; FakeXhr.plan = {};
});

describe('uploadFileDirect', () => {
  it('signs, uploads straight to Cloudinary with progress, then confirms', async () => {
    FakeXhr.plan = { progress: [[10, 100], [100, 100]] };
    const d = deps();
    const pct: number[] = [];
    const out = await uploadFileDirect(FILE, d, { onProgress: (p) => pct.push(p) });
    expect(out.url).toBe('https://res.cloudinary.com/x');
    expect(d.calls).toEqual(['sign', 'confirm']);
    expect(FakeXhr.last!.url).toBe(SIGNED.uploadUrl);
    const parts = Object.fromEntries((FakeXhr.last!.sent as FakeForm).parts.map(([k, v]) => [k, v]));
    expect(parts).toMatchObject({ api_key: 'k', signature: 'sig', timestamp: '1', type: 'upload', public_id: SIGNED.publicId });
    expect(parts.file).toMatchObject({ uri: FILE.uri, type: 'video/mp4' });
    expect(pct[0]).toBe(0);
    expect(pct).toContain(10);
    expect(pct[pct.length - 1]).toBe(100);
    expect(Math.max(...pct.slice(0, -1))).toBeLessThanOrEqual(99);
  });

  it('declares the picked size when signing', async () => {
    const d = deps();
    await uploadFileDirect(FILE, d);
    expect(d.sign).toHaveBeenCalledWith({ mimeType: 'video/mp4', sizeBytes: FILE.size });
  });

  it("falls back to multipart when the backend says mode:'server'", async () => {
    const d = deps({ sign: jest.fn(async () => ({ mode: 'server' as const })) });
    const pct: number[] = [];
    const out = await uploadFileDirect(FILE, d, { onProgress: (p) => pct.push(p) });
    expect(out.url).toBe('https://server/x');
    expect(FakeXhr.last).toBeNull();
    expect(pct).toEqual([100]);
  });

  it('fails fast on empty / absurdly large files without calling the backend', async () => {
    const d = deps();
    await expect(uploadFileDirect({ ...FILE, size: 0 }, d)).rejects.toThrow(/empty/);
    await expect(uploadFileDirect({ ...FILE, size: 150 * 1024 * 1024 }, d)).rejects.toThrow(/too large/);
    expect(d.sign).not.toHaveBeenCalled();
  });

  it('maps a network failure and Cloudinary rejections to readable errors', async () => {
    FakeXhr.plan = { networkError: true };
    await expect(uploadFileDirect(FILE, deps())).rejects.toThrow(NETWORK_ERROR);
    FakeXhr.plan = { status: 400, body: { error: { message: 'File size too large. Got 500000000. Maximum is 104857600' } } };
    await expect(uploadFileDirect(FILE, deps())).rejects.toThrow('That file is too large.');
    FakeXhr.plan = { status: 400, body: { error: { message: 'Invalid image file' } } };
    await expect(uploadFileDirect(FILE, deps())).rejects.toThrow('not supported');
    FakeXhr.plan = { status: 401, body: { error: { message: 'Stale request - reported time is in the past (timestamp expired)' } } };
    await expect(uploadFileDirect(FILE, deps())).rejects.toThrow('expired');
    const d = deps();
    FakeXhr.plan = { status: 500, body: {} };
    await expect(uploadFileDirect(FILE, d)).rejects.toThrow('Upload failed');
    expect(d.confirm).not.toHaveBeenCalled();
  });

  it('retries confirm once on a network blip, but not on a real rejection', async () => {
    let n = 0;
    const flaky = deps({ confirm: jest.fn(async () => { if (n++ === 0) throw Object.assign(new Error('offline'), { statusCode: 0 }); return { url: 'ok' }; }) });
    expect((await uploadFileDirect(FILE, flaky)).url).toBe('ok');
    expect(flaky.confirm).toHaveBeenCalledTimes(2);
    const rejected = deps({ confirm: jest.fn(async () => { throw Object.assign(new Error('bad content'), { statusCode: 400 }); }) });
    await expect(uploadFileDirect(FILE, rejected)).rejects.toThrow('bad content');
    expect(rejected.confirm).toHaveBeenCalledTimes(1);
  });

  it('a missing picker size still signs (server re-measures at confirm)', async () => {
    const d = deps();
    await uploadFileDirect({ ...FILE, size: undefined }, d);
    expect(d.sign).toHaveBeenCalledWith({ mimeType: 'video/mp4', sizeBytes: 1 });
  });
});
