/**
 * Static guards for the performance work (see docs/PERFORMANCE.md).
 * They read source text on purpose: cheap, and they fail the moment someone
 * reintroduces a pattern that made the app janky.
 */
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '../../src');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?|jsx?)$/.test(e.name)) out.push(p);
  }
  return out;
}
const files = walk(SRC);
const rel = (f: string) => path.relative(SRC, f);

describe('image pipeline', () => {
  it('no raw <Image source={{ uri }}> / ImageBackground outside OptimizedImage', () => {
    const offenders = files
      .filter((f) => !f.endsWith('components/OptimizedImage.tsx'))
      .filter((f) => /<Image[^>]*source=\{\{\s*uri|<Image\s+source=\{\{|<ImageBackground/s.test(fs.readFileSync(f, 'utf8')))
      .map(rel);
    expect(offenders).toEqual([]);
  });

  it('no Image.prefetch outside the prefetch helper (so URLs always match the rendered size)', () => {
    const offenders = files
      .filter((f) => !f.endsWith('utils/imagePrefetch.ts'))
      .filter((f) => /Image\.prefetch\(/.test(fs.readFileSync(f, 'utf8')))
      .map(rel);
    expect(offenders).toEqual([]);
  });
});

describe('hot lists', () => {
  const HOT = [
    'features/foodfeed/screens/ReelViewer.tsx',
    'features/foodfeed/screens/FoodFeed.tsx',
  ];
  it.each(HOT)('%s tunes its FlatList', (file) => {
    const src = fs.readFileSync(path.join(SRC, file), 'utf8');
    expect(src).toMatch(/<FlatList/);
    expect(src).toMatch(/windowSize=/);
    expect(src).toMatch(/maxToRenderPerBatch=/);
    expect(src).toMatch(/initialNumToRender=/);
    expect(src).toMatch(/removeClippedSubviews/);
    expect(src).toMatch(/keyExtractor=/);
  });

  it('ReelViewer pages with getItemLayout + viewability minimumViewTime', () => {
    const src = fs.readFileSync(path.join(SRC, 'features/foodfeed/screens/ReelViewer.tsx'), 'utf8');
    expect(src).toMatch(/getItemLayout=/);
    expect(src).toMatch(/pagingEnabled/);
    expect(src).toMatch(/minimumViewTime/);
  });

  it('ReelViewer renderItem is a stable useCallback and rows are memoised', () => {
    const viewer = fs.readFileSync(path.join(SRC, 'features/foodfeed/screens/ReelViewer.tsx'), 'utf8');
    expect(viewer).toMatch(/const renderItem = useCallback/);
    const card = fs.readFileSync(path.join(SRC, 'features/foodfeed/components/ReelCard.tsx'), 'utf8');
    expect(card).toMatch(/export default React\.memo\(|export default memo\(/);
  });
});

describe('release hygiene', () => {
  it('babel strips console.* in production', () => {
    const babel = fs.readFileSync(path.join(__dirname, '../../babel.config.js'), 'utf8');
    expect(babel).toMatch(/transform-remove-console/);
  });
  it('metro enables inlineRequires', () => {
    const metro = fs.readFileSync(path.join(__dirname, '../../metro.config.js'), 'utf8');
    expect(metro).toMatch(/inlineRequires:\s*true/);
  });
});
