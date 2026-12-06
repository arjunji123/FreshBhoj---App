import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'src');
function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/bhoju3dHtml/.test(e.name)) out.push(p);
  }
  return out;
}
const files = walk(SRC);
const read = (f: string) => fs.readFileSync(f, 'utf8');

describe('release / config guards', () => {
  it('no console.log/console.debug in app source (tokens must never be logged)', () => {
    const hits = files.filter((f) => /console\.(log|debug)\(/.test(read(f))).map((f) => path.relative(ROOT, f));
    expect(hits).toEqual([]);
  });

  it('no console.* call prints a token, otp or authorization header', () => {
    const bad: string[] = [];
    for (const f of files) {
      for (const line of read(f).split('\n')) {
        if (/console\.\w+\(/.test(line) && /(accessToken|refreshToken|Authorization|bearer|\botp\b|password)/i.test(line)) bad.push(`${path.relative(ROOT, f)}: ${line.trim()}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('no hardcoded production/live backend host or secrets in src', () => {
    const bad: string[] = [];
    for (const f of files) {
      const t = read(f);
      if (/AIza[0-9A-Za-z_-]{30,}/.test(t)) bad.push(`${path.relative(ROOT, f)}: google api key`);
      if (/sk_(live|test)_[0-9a-zA-Z]+|rzp_(live|test)_[0-9a-zA-Z]+/.test(t)) bad.push(`${path.relative(ROOT, f)}: payment key`);
      if (/vercel\.app/.test(t)) bad.push(`${path.relative(ROOT, f)}: vercel host`);
    }
    expect(bad).toEqual([]);
  });

  it('dev-only OTP is never hardcoded or auto-filled in screens', () => {
    const bad = files.filter((f) => /['"]123456['"]/.test(read(f))).map((f) => path.relative(ROOT, f));
    expect(bad).toEqual([]);
  });

  it('API clients only fall back to the emulator host, never a live URL', () => {
    for (const f of ['src/api/client.ts', 'src/features/kitchenPartner/api/kitchenClient.ts']) {
      expect(read(path.join(ROOT, f))).toContain("'http://10.0.2.2:3000/api/v1'");
    }
  });

  it('prod flavour disables cleartext traffic; only dev/stage allow it', () => {
    const g = read(path.join(ROOT, 'android/app/build.gradle'));
    const block = (name: string) => g.match(new RegExp(`${name}\\s*\\{[\\s\\S]*?usesCleartextTraffic:\\s*"(true|false)"`))?.[1];
    expect(block('prod')).toBe('false');
  });

  it('prodrelease uses .env.prod and the build fails closed when it is missing/unsafe', () => {
    const g = read(path.join(ROOT, 'android/app/build.gradle'));
    expect(g).toMatch(/prodrelease:\s*"\.env\.prod"/);
    // dev/stage never use the prod file; prod never silently falls back to the dev file
    expect(g).toMatch(/devrelease:\s*"\.env"/);
    expect(g).toMatch(/stagerelease:\s*"\.env"/);
    expect(g).toContain('GradleException');
    expect(g).toContain('APP_ENV=prod');
    expect(g).toMatch(/http:\\\/\\\//); // https-only API_BASE_URL check
  });

  it('a prod env template exists and is safe to commit (no secrets, https, APP_ENV=prod)', () => {
    const tpl = read(path.join(ROOT, '.env.prod.example'));
    expect(tpl).toMatch(/^APP_ENV=prod$/m);
    expect(tpl).toMatch(/^API_BASE_URL=https:\/\//m);
    expect(tpl).toMatch(/^GOOGLE_MAPS_API_KEY=$/m); // key left blank in the template
    expect(read(path.join(ROOT, '.gitignore'))).toContain('!.env.prod.example');
  });

  it('release build is signed with the release config, not debug', () => {
    const g = read(path.join(ROOT, 'android/app/build.gradle'));
    const release = g.match(/buildTypes\s*\{[\s\S]*?release\s*\{([\s\S]*?)\n\s{8}\}/)?.[1] ?? '';
    expect(release).toContain('signingConfigs.release');
    expect(release).not.toContain('signingConfigs.debug');
  });

  it('secrets files are git-ignored (.env.*, keystores)', () => {
    const gi = read(path.join(ROOT, '.gitignore'));
    expect(gi).toMatch(/\.env/);
    expect(gi).toMatch(/keystore|\.jks/);
  });
});
