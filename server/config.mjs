import fs from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_IGNORE_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'Library',
  'Temp',
  'Obj',
  'Logs',
  'UserSettings',
  'Intermediate',
  'Saved',
  'Binaries',
  'DerivedDataCache',
  '.godot',
  '.import',
  '.next',
  '.vite',
  '.turbo',
  '_snapshots',
]);

export function parseCliArgs(argv) {
  const result = {
    help: false,
    dev: false,
    root: null,
    boards: null,
    assets: null,
    port: null,
    title: null,
    author: null,
    rendering: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      result.help = true;
    } else if (arg === '--dev') {
      result.dev = true;
    } else if (arg === '--root' && argv[i + 1]) {
      result.root = argv[++i];
    } else if (arg === '--boards' && argv[i + 1]) {
      result.boards = argv[++i];
    } else if (arg === '--assets' && argv[i + 1]) {
      result.assets = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    } else if ((arg === '-p' || arg === '--port') && argv[i + 1]) {
      result.port = Number(argv[++i]);
    } else if (arg === '--title' && argv[i + 1]) {
      result.title = argv[++i];
    } else if (arg === '--author' && argv[i + 1]) {
      result.author = argv[++i];
    } else if (arg === '--rendering' && argv[i + 1]) {
      result.rendering = argv[++i];
    }
  }

  return result;
}

export function printHelp() {
  console.log(`
Frameboard — Local-first visual storyboard & redline studio

Usage:
  frameboard [options]                         Start local studio server
  frameboard summary <boardId>                 Print compact JSON summary (LLM-friendly)
  frameboard note add <boardId> [flags]        Add a note card (live SSE if server is up)
  frameboard card <add|patch|delete> <boardId> [cardId] [flags]
  frameboard arrow <add|delete> <boardId> [arrowId] [flags]
  frameboard thread <open|reply|resolve|reopen|list|delete> <boardId> [threadId] [flags]
  frameboard listen <sessionCode> [--timeout <sec>]  Wait for live events from paired board

Server Options:
  --root <path>              Project root directory (default: cwd)
  --boards <path>            Directory for board JSON files (default: docs/boards)
  --assets <dir[,dir2]>      Asset directory or comma-separated list (default: scan root)
  -p, --port <number>        HTTP port (default: 4173 or PORT env)
  --title <string>           Project title in topbar (default: root folder name)
  --author <string>          Label for human notes (default: Human)
  --rendering <smooth|pixel> Default image rendering mode (default: smooth)
  -h, --help                 Show this help message
`);
}

async function readJsonIfExists(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function resolveConfig(cliArgs = {}) {
  const rootDir = path.resolve(cliArgs.root || process.cwd());
  const fileCfg =
    (await readJsonIfExists(path.join(rootDir, 'frameboard.config.json'))) ||
    (await readJsonIfExists(path.join(rootDir, 'storyboard.config.json'))) ||
    {};

  const boardsRel = cliArgs.boards || fileCfg.boardsDir || 'docs/boards';
  const boardsDir = path.resolve(rootDir, boardsRel);
  const snapshotsDir = path.join(boardsDir, '_snapshots');

  const rawAssetsDirs = cliArgs.assets || fileCfg.assetsDirs || null;
  const assetsDirs = Array.isArray(rawAssetsDirs) && rawAssetsDirs.length > 0
    ? rawAssetsDirs
    : ['.'];

  const port = Number(cliArgs.port || process.env.PORT || fileCfg.port || 4173);
  const title = cliArgs.title || fileCfg.title || path.basename(rootDir);
  const author = cliArgs.author || fileCfg.author || 'Human';
  const defaultRendering =
    cliArgs.rendering === 'pixel' || cliArgs.rendering === 'smooth'
      ? cliArgs.rendering
      : fileCfg.defaultRendering === 'pixel'
        ? 'pixel'
        : 'smooth';

  const autoDetectSpritesheet = Boolean(fileCfg.autoDetectSpritesheet ?? false);

  return {
    rootDir,
    boardsRel,
    boardsDir,
    snapshotsDir,
    assetsDirs,
    port,
    title,
    author,
    defaultRendering,
    autoDetectSpritesheet,
    dev: Boolean(cliArgs.dev),
  };
}
