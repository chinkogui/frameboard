import fs from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_IGNORE_DIRS } from './config.mjs';

const IMAGE_EXT_RE = /\.(png|gif|webp|jpg|jpeg|svg)$/i;

export async function readPngSize(filePath) {
  try {
    const fh = await fs.open(filePath, 'r');
    const buf = Buffer.alloc(24);
    await fh.read(buf, 0, 24, 0);
    await fh.close();
    if (buf.toString('ascii', 1, 4) === 'PNG') {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
  } catch {
    // ignore unreadable headers
  }
  return null;
}

async function walkDir(dir, rootDir, seen) {
  const results = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.isDirectory()) continue;
    if (entry.isDirectory() && DEFAULT_IGNORE_DIRS.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = await walkDir(full, rootDir, seen);
      results.push(...nested);
    } else if (IMAGE_EXT_RE.test(entry.name)) {
      const rel = path.relative(rootDir, full).split(path.sep).join('/');
      if (seen.has(rel)) continue;
      seen.add(rel);
      const size = entry.name.toLowerCase().endsWith('.png')
        ? await readPngSize(full)
        : null;
      results.push({ path: rel, name: entry.name, size });
    }
  }
  return results;
}

export async function listProjectAssets(rootDir, assetsDirs) {
  const seen = new Set();
  const all = [];
  for (const relDir of assetsDirs) {
    const target = path.resolve(rootDir, relDir);
    if (target !== rootDir && !target.startsWith(rootDir + path.sep)) continue;
    const found = await walkDir(target, rootDir, seen);
    all.push(...found);
  }
  all.sort((a, b) => a.path.localeCompare(b.path));
  return all;
}
