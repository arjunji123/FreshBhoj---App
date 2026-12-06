/** Minimal fetch fake: queue responses, inspect calls. */
export interface FakeRes {
  status: number;
  body?: unknown;
  /** raw text body (overrides JSON.stringify(body)) */
  text?: string;
}

export function makeResponse(r: FakeRes) {
  const text = r.text ?? (r.body === undefined ? '' : JSON.stringify(r.body));
  return {
    ok: r.status >= 200 && r.status < 300,
    status: r.status,
    text: async () => text,
    json: async () => JSON.parse(text),
  };
}

export function installFetch(handler: (url: string, init: any, callIndex: number) => FakeRes | Promise<FakeRes> | Error) {
  const calls: { url: string; init: any }[] = [];
  const fn = jest.fn(async (url: string, init: any) => {
    const idx = calls.length;
    calls.push({ url, init });
    const out = await handler(url, init, idx);
    if (out instanceof Error) throw out;
    return makeResponse(out) as any;
  });
  (global as any).fetch = fn;
  return { fn, calls };
}
