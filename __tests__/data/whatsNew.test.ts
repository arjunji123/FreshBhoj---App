import fs from 'fs';
import path from 'path';
import { WHATS_NEW } from '@features/profile/data/whatsNew';

const appFile = path.resolve(__dirname, '../../src/features/profile/data/whatsNew.ts');
const websiteFile = path.resolve(__dirname, '../../../Freshbhoj-website/lib/whatsNew.ts');

describe("What's New data integrity", () => {
  it('is non-empty and newest-first with unique YYYY-MM months', () => {
    expect(WHATS_NEW.length).toBeGreaterThan(0);
    const months = WHATS_NEW.map((m) => m.month);
    months.forEach((m) => expect(m).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/));
    expect(new Set(months).size).toBe(months.length);
    expect([...months].sort().reverse()).toEqual(months);
  });

  it('every month has a headline and every item has tag/title/text', () => {
    WHATS_NEW.forEach((m) => {
      expect(m.headline.trim()).not.toBe('');
      expect(m.items.length).toBeGreaterThan(0);
      m.items.forEach((i) => {
        expect(['new', 'better']).toContain(i.tag);
        expect(i.title.trim().length).toBeGreaterThan(0);
        expect(i.text.trim().length).toBeGreaterThan(0);
      });
    });
  });

  it('customer copy has no raw technical jargon or all-caps "Bhoj Fit"', () => {
    const all = JSON.stringify(WHATS_NEW);
    expect(all).not.toMatch(/BHOJ FIT|BhojFit|\bNew Bhoj Fit/);
    expect(all).not.toMatch(/\b(API|JWT|endpoint|null|undefined)\b/);
  });

  const hasWebsite = fs.existsSync(websiteFile);
  (hasWebsite ? it : it.skip)('is byte-identical to the website copy (KEEP IN SYNC)', () => {
    expect(fs.readFileSync(appFile, 'utf8')).toBe(fs.readFileSync(websiteFile, 'utf8'));
  });
});
