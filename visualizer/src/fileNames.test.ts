import { expect, it } from 'vitest';

const files = Object.keys(import.meta.glob('./**/*.{ts,tsx}'));

it('has no two files whose names differ only by capitals or ending', () => {
  // Windows and Mac usually ignore capitals, so there `./Pulse` would find pulse.ts before Pulse.tsx.
  const seen = new Map<string, string>();
  const clashes: string[] = [];
  for (const file of files) {
    const plain = file.replace(/\.tsx?$/, '').toLowerCase();
    const other = seen.get(plain);
    if (other) clashes.push(`${other} and ${file}`);
    seen.set(plain, file);
  }
  expect(files.length).toBeGreaterThan(50);
  expect(clashes).toEqual([]);
});
