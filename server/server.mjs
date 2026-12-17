import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listProjectAssets } from './assets.mjs';
import { generateContextMarkdown } from './markdown.mjs';
import {
  addArrowToBoard,
  addCardToBoard,
  buildBoardSummary,
  deleteArrowFromBoard,
  deleteCardFromBoard,
  ensureBoardDirs,
  patchCardInBoard,
  readBoard,
  sanitizeBoardId,
  writeBoard,
} from './boardOps.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIST_DIR = path.resolve(__dirname, '..', 'dist', 'web');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.md': 'text/markdown; charset=utf-8',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Frameboard': '1',
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf-8');
}

async function serveFile(res, filePath) {
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) return sendError(res, 404, 'File not found');
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const data = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  } catch {
    sendError(res, 404, 'File not found');
  }
}

export function startServer(config) {
  const sseClients = new Set();

  function broadcast(event, payload) {
    const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(frame);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  const heartbeat = setInterval(() => {
    for (const client of sseClients) {
      try {
        client.write(': ping\n\n');
      } catch {
        sseClients.delete(client);
      }
    }
  }, 25000);
  heartbeat.unref?.();

  async function handleApi(req, res, urlObj) {
    const pathname = urlObj.pathname;

    if (pathname === '/api/events' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
      sseClients.add(res);
      req.on('close', () => {
        sseClients.delete(res);
      });
      return;
    }

    if (pathname === '/api/config' && req.method === 'GET') {
      return sendJson(res, 200, {
        title: config.title,
        author: config.author,
        boardsDir: config.boardsRel,
        assetsDirs: config.assetsDirs,
        defaultRendering: config.defaultRendering,
        autoDetectSpritesheet: config.autoDetectSpritesheet,
      });
    }

    if (pathname === '/api/boards' && req.method === 'GET') {
      await ensureBoardDirs(config);
      const files = await fs.readdir(config.boardsDir);
      const boards = [];
      for (const file of files.sort()) {
        if (!file.endsWith('.json')) continue;
        const id = file.slice(0, -5);
        try {
          const raw = await fs.readFile(path.join(config.boardsDir, file), 'utf-8');
          const parsed = JSON.parse(raw);
          boards.push({
            id,
            title: parsed.title || id,
            updatedAt: parsed.updatedAt || null,
            cardCount: (parsed.cards || []).length,
          });
        } catch {
          boards.push({ id, title: id, updatedAt: null, cardCount: 0 });
        }
      }
      return sendJson(res, 200, { boards });
    }

    if (pathname === '/api/boards' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      const id = sanitizeBoardId(body.id || `board_${Date.now()}`);
      if (!id) return sendError(res, 400, 'Invalid board id');
      const board = await writeBoard(config, {
        id,
        title: body.title || id,
        description: body.description || '',
        rendering: body.rendering || config.defaultRendering,
        viewport: { x: 100, y: 100, zoom: 0.75 },
        cards: [],
        arrows: [],
        strokes: [],
      });
      broadcast('board:created', { boardId: board.id, title: board.title });
      return sendJson(res, 201, board);
    }

    const summaryMatch = pathname.match(/^\/api\/boards\/([a-zA-Z0-9_-]+)\/summary$/);
    if (summaryMatch && req.method === 'GET') {
      try {
        const board = await readBoard(config, summaryMatch[1]);
        return sendJson(res, 200, buildBoardSummary(board));
      } catch {
        return sendError(res, 404, `Board '${summaryMatch[1]}' not found`);
      }
    }

    const cardsMatch = pathname.match(/^\/api\/boards\/([a-zA-Z0-9_-]+)\/cards$/);
    if (cardsMatch && req.method === 'POST') {
      try {
        const board = await readBoard(config, cardsMatch[1]);
        const body = JSON.parse((await readBody(req)) || '{}');
        const result = addCardToBoard(board, body);
        await writeBoard(config, result.board);
        broadcast('card:added', {
          boardId: board.id,
          card: result.card,
          arrow: result.arrow,
        });
        return sendJson(res, 201, {
          ok: true,
          card: result.card,
          arrow: result.arrow,
        });
      } catch (err) {
        return sendError(res, 404, String(err.message || err));
      }
    }

    const cardItemMatch = pathname.match(
      /^\/api\/boards\/([a-zA-Z0-9_-]+)\/cards\/([a-zA-Z0-9_-]+)$/
    );
    if (cardItemMatch) {
      const boardId = cardItemMatch[1];
      const cardId = cardItemMatch[2];
      try {
        const board = await readBoard(config, boardId);
        if (req.method === 'PATCH') {
          const patch = JSON.parse((await readBody(req)) || '{}');
          const result = patchCardInBoard(board, cardId, patch);
          if (!result) return sendError(res, 404, `Card '${cardId}' not found`);
          await writeBoard(config, result.board);
          broadcast('card:updated', { boardId: board.id, card: result.card });
          return sendJson(res, 200, { ok: true, card: result.card });
        }
        if (req.method === 'DELETE') {
          const result = deleteCardFromBoard(board, cardId);
          if (!result) return sendError(res, 404, `Card '${cardId}' not found`);
          await writeBoard(config, result.board);
          broadcast('card:deleted', { boardId: board.id, cardId });
          return sendJson(res, 200, { ok: true, cardId });
        }
      } catch (err) {
        return sendError(res, 404, String(err.message || err));
      }
    }

    const arrowsMatch = pathname.match(/^\/api\/boards\/([a-zA-Z0-9_-]+)\/arrows$/);
    if (arrowsMatch && req.method === 'POST') {
      try {
        const board = await readBoard(config, arrowsMatch[1]);
        const body = JSON.parse((await readBody(req)) || '{}');
        const result = addArrowToBoard(board, body);
        await writeBoard(config, result.board);
        broadcast('arrow:added', { boardId: board.id, arrow: result.arrow });
        return sendJson(res, 201, { ok: true, arrow: result.arrow });
      } catch (err) {
        return sendError(res, 400, String(err.message || err));
      }
    }

    const arrowItemMatch = pathname.match(
      /^\/api\/boards\/([a-zA-Z0-9_-]+)\/arrows\/([a-zA-Z0-9_-]+)$/
    );
    if (arrowItemMatch && req.method === 'DELETE') {
      try {
        const board = await readBoard(config, arrowItemMatch[1]);
        const arrowId = arrowItemMatch[2];
        const result = deleteArrowFromBoard(board, arrowId);
        if (!result) return sendError(res, 404, `Arrow '${arrowId}' not found`);
        await writeBoard(config, result.board);
        broadcast('arrow:deleted', { boardId: board.id, arrowId });
        return sendJson(res, 200, { ok: true, arrowId });
      } catch (err) {
        return sendError(res, 404, String(err.message || err));
      }
    }

    const boardMatch = pathname.match(/^\/api\/boards\/([a-zA-Z0-9_-]+)$/);
    if (boardMatch) {
      const id = sanitizeBoardId(boardMatch[1]);

      if (req.method === 'GET') {
        try {
          const board = await readBoard(config, id);
          return sendJson(res, 200, board);
        } catch {
          return sendError(res, 404, `Board '${id}' not found`);
        }
      }

      if (req.method === 'PUT') {
        const body = JSON.parse((await readBody(req)) || '{}');
        body.id = id;
        const saved = await writeBoard(config, body);
        return sendJson(res, 200, { ok: true, updatedAt: saved.updatedAt });
      }
    }

    const exportMatch = pathname.match(/^\/api\/boards\/([a-zA-Z0-9_-]+)\/export$/);
    if (exportMatch && req.method === 'POST') {
      await ensureBoardDirs(config);
      const id = sanitizeBoardId(exportMatch[1]);
      const body = JSON.parse((await readBody(req)) || '{}');
      const board = body.board;
      if (!board) return sendError(res, 400, 'Missing board payload');
      board.id = id;
      await writeBoard(config, board);
      const md = generateContextMarkdown(board, config.author);
      const mdPath = path.join(config.snapshotsDir, `${id}_context.md`);
      await fs.writeFile(mdPath, md, 'utf-8');
      const boardsRelNorm = config.boardsRel.replace(/\\/g, '/').replace(/\/+$/, '');
      return sendJson(res, 200, {
        ok: true,
        contextPath: `${boardsRelNorm}/_snapshots/${id}_context.md`,
        boardPath: `${boardsRelNorm}/${id}.json`,
      });
    }

    if (pathname === '/api/assets' && req.method === 'GET') {
      const assets = await listProjectAssets(config.rootDir, config.assetsDirs);
      return sendJson(res, 200, { assets });
    }

    return sendError(res, 404, 'Not found');
  }

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(urlObj.pathname);

      if (pathname.startsWith('/api/')) {
        return await handleApi(req, res, urlObj);
      }

      if (pathname.startsWith('/repo/')) {
        const rel = pathname.slice('/repo/'.length);
        const resolved = path.resolve(config.rootDir, rel);
        if (!resolved.startsWith(config.rootDir + path.sep)) {
          return sendError(res, 403, 'Forbidden');
        }
        return await serveFile(res, resolved);
      }

      const staticRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const resolved = path.resolve(WEB_DIST_DIR, staticRel);
      if (!resolved.startsWith(WEB_DIST_DIR + path.sep) && resolved !== WEB_DIST_DIR) {
        return sendError(res, 403, 'Forbidden');
      }

      try {
        await fs.stat(resolved);
        return await serveFile(res, resolved);
      } catch {
        try {
          await fs.stat(path.join(WEB_DIST_DIR, 'index.html'));
          return await serveFile(res, path.join(WEB_DIST_DIR, 'index.html'));
        } catch {
          res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(
            'Frameboard frontend not built yet. Run "npm run build" or use Vite dev server ("npm run dev").'
          );
        }
      }
    } catch (err) {
      console.error(err);
      sendError(res, 500, String(err.message || err));
    }
  });

  server.listen(config.port, '127.0.0.1', () => {
    console.log(`Frameboard (${config.title}) running at http://localhost:${config.port}`);
    console.log(`Root: ${config.rootDir}`);
    console.log(`Boards: ${config.boardsDir}`);
    console.log(`Assets: ${config.assetsDirs.join(', ')}`);
  });

  return server;
}
