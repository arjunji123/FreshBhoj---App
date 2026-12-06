import fs from 'fs';
import path from 'path';
import { LEGAL_DOCS } from '@features/authentication/constants/legalContent';

const backendFile = path.resolve(__dirname, '../../../freshbhoj backend/src/modules/platform/legal/legal.constants.ts');

describe('legal documents', () => {
  it('has a Refund & Cancellation Policy fallback with sections', () => {
    expect(LEGAL_DOCS.refund.title).toBe('Refund & Cancellation Policy');
    expect(LEGAL_DOCS.refund.sections.length).toBeGreaterThan(3);
    LEGAL_DOCS.refund.sections.forEach((s) => {
      expect(s.heading.trim()).not.toBe('');
      expect(s.body.trim()).not.toBe('');
    });
  });

  it('the Refund screen is registered, typed and linked from Settings', () => {
    const src = path.resolve(__dirname, '../../src');
    const read = (p: string) => fs.readFileSync(path.join(src, p), 'utf8');
    expect(read('app/navigation/private/PrivateStack.tsx')).toContain('name="RefundPolicy"');
    expect(read('app/navigation/navigation.types.ts')).toContain('RefundPolicy: undefined');
    expect(read('features/profile/screens/Preferences.tsx')).toContain("navigate('RefundPolicy')");
  });

  // The backend (GET /legal/refund) is the source of truth; the bundled copy must not drift from it.
  (fs.existsSync(backendFile) ? it : it.skip)('bundled refund copy matches the backend text', () => {
    const backend = fs.readFileSync(backendFile, 'utf8');
    for (const s of LEGAL_DOCS.refund.sections) {
      expect(backend).toContain(s.heading);
      expect(backend).toContain(JSON.stringify(s.body).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'").slice(0, 60));
    }
  });
});
