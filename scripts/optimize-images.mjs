/**
 * Optimize images: resize + convert to WebP + delete originals.
 *
 * Usage: node scripts/optimize-images.mjs
 *
 * - Target directory: public/dogs/
 * - Resize to max 1200px wide (preserves aspect ratio)
 * - Convert to WebP quality 80
 * - Deletes source JPG/PNG only if WebP was created successfully
 */

import sharp from 'sharp';
import { readdir, stat, unlink } from 'node:fs/promises';
import { join, parse } from 'node:path';

const DIR = 'public/dogs';
const MAX_WIDTH = 1200;
const QUALITY = 80;

const files = await readdir(DIR);
const sources = files.filter((f) => /\.(jpe?g|png)$/i.test(f));

if (sources.length === 0) {
  console.log('No JPG/PNG to optimize.');
  process.exit(0);
}

let totalBefore = 0;
let totalAfter = 0;
let converted = 0;

for (const file of sources) {
  const srcPath = join(DIR, file);
  const name = parse(file).name;
  const destPath = join(DIR, `${name}.webp`);

  const before = (await stat(srcPath)).size;
  totalBefore += before;

  try {
    await sharp(srcPath)
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toFile(destPath);

    const after = (await stat(destPath)).size;
    totalAfter += after;
    converted++;

    await unlink(srcPath);

    const pct = Math.round((1 - after / before) * 100);
    console.log(`  ${file}  ${fmt(before)} → ${fmt(after)}  (-${pct}%)`);
  } catch (err) {
    console.error(`  FAILED: ${file} — ${err.message}`);
  }
}

const savedPct = Math.round((1 - totalAfter / totalBefore) * 100);
console.log(`\nDone: ${converted}/${sources.length} converted`);
console.log(`Total: ${fmt(totalBefore)} → ${fmt(totalAfter)}  (-${savedPct}%)`);

function fmt(bytes) {
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
}
