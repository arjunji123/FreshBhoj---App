import fs from 'fs';
import path from 'path';

const SRC = path.resolve(__dirname, '../../src');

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

const registered = new Set<string>();
for (const f of files.filter((f) => f.includes(`${path.sep}navigation${path.sep}`))) {
  for (const m of read(f).matchAll(/<\w+\.Screen\s+name="([A-Za-z0-9_]+)"/g)) registered.add(m[1]);
}
const kitchenRegistered = new Set<string>();
for (const f of files.filter((f) => f.includes('kitchenPartner') && f.includes('navigation'))) {
  for (const m of read(f).matchAll(/<\w+\.Screen\s+name="([A-Za-z0-9_]+)"/g)) kitchenRegistered.add(m[1]);
}

describe('navigation route registry', () => {
  it('finds a sane number of registered screens', () => {
    expect(registered.size).toBeGreaterThan(40);
    ['Login', 'OTP', 'MainTabs', 'Cart', 'Checkout', 'MealDetail', 'KitchenTabs'].forEach((r) => expect(registered).toContain(r));
  });

  it("every navigate/push/replace('Name') string used in src is a registered screen", () => {
    const missing: string[] = [];
    for (const f of files) {
      const text = read(f);
      for (const m of text.matchAll(/\b(?:navigate|push|replace|navigateToRoot)\(\s*'([A-Z][A-Za-z0-9]+)'/g)) {
        if (!registered.has(m[1])) missing.push(`${path.relative(SRC, f)} -> ${m[1]}`);
      }
      for (const m of text.matchAll(/\bnavigate\(\s*\{\s*name:\s*'([A-Z][A-Za-z0-9]+)'/g)) {
        if (!registered.has(m[1])) missing.push(`${path.relative(SRC, f)} -> ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('no duplicate screen names inside a single stack file', () => {
    const dups: string[] = [];
    for (const f of files.filter((f) => f.includes(`${path.sep}navigation${path.sep}`))) {
      const names = [...read(f).matchAll(/<\w+\.Screen\s+name="([A-Za-z0-9_]+)"/g)].map((m) => m[1]);
      const seen = new Set<string>();
      names.forEach((n) => (seen.has(n) ? dups.push(`${path.basename(f)}:${n}`) : seen.add(n)));
    }
    expect(dups).toEqual([]);
  });

  it('every registered screen name appears in the ParamList types', () => {
    const types = read(path.join(SRC, 'app/navigation/navigation.types.ts'));
    const kitchenTypes = files.filter((f) => f.includes('kitchenPartner')).map(read).join('\n');
    const all = types + kitchenTypes;
    const untyped = [...registered].filter((n) => !new RegExp(`\\b${n}\\s*[:?]`).test(all));
    expect(untyped).toEqual([]);
  });
});
