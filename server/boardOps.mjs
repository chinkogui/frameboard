import fs from 'node:fs/promises';
import path from 'node:path';

export function sanitizeBoardId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function ensureBoardDirs(config) {
  await fs.mkdir(config.boardsDir, { recursive: true });
  await fs.mkdir(config.snapshotsDir, { recursive: true });
}

export async function readBoard(config, rawId) {
  const id = sanitizeBoardId(rawId);
  if (!id) throw new Error('Invalid board id');
  const filePath = path.join(config.boardsDir, `${id}.json`);
  const raw = await fs.readFile(filePath, 'utf-8');
  const board = JSON.parse(raw);
  if (!board.cards) board.cards = [];
  if (!board.arrows) board.arrows = [];
  if (!board.strokes) board.strokes = [];
  if (!board.threads) board.threads = [];
  if (!board.viewport) board.viewport = { x: 100, y: 100, zoom: 0.75 };
  return board;
}

export async function writeBoard(config, board) {
  await ensureBoardDirs(config);
  const id = sanitizeBoardId(board.id);
  if (!id) throw new Error('Invalid board id');
  board.id = id;
  board.updatedAt = new Date().toISOString();
  const filePath = path.join(config.boardsDir, `${id}.json`);
  await fs.writeFile(filePath, JSON.stringify(board, null, 2), 'utf-8');
  return board;
}

function findSectionFor(board, x, y) {
  for (const c of board.cards || []) {
    if (c.type !== 'section') continue;
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
      return { id: c.id, title: c.title || c.id };
    }
  }
  return null;
}

export function buildBoardSummary(board) {
  const sections = (board.cards || [])
    .filter((c) => c.type === 'section')
    .map((s) => ({
      id: s.id,
      title: s.title || s.id,
      subtitle: s.subtitle || '',
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
    }));

  const cards = (board.cards || [])
    .filter((c) => c.type !== 'section')
    .map((c) => {
      const sec = findSectionFor(board, c.x, c.y);
      const base = {
        id: c.id,
        type: c.type,
        title: c.title || '',
        sectionId: sec?.id || null,
        sectionTitle: sec?.title || 'Geral',
        x: c.x,
        y: c.y,
        w: c.w,
        h: c.h,
      };
      if (c.type === 'note') {
        return { ...base, role: c.role || 'human', text: c.text || '' };
      }
      return {
        ...base,
        src: c.src || '',
        caption: c.caption || '',
      };
    });

  const redlines = [];
  const seen = new Set();
  for (const stroke of board.strokes || []) {
    if (!stroke.points || stroke.points.length === 0) continue;
    const xs = stroke.points.map((p) => p.x);
    const ys = stroke.points.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const hit = (board.cards || []).find(
      (c) =>
        c.type !== 'section' &&
        cx >= c.x &&
        cx <= c.x + c.w &&
        cy >= c.y &&
        cy <= c.y + c.h
    );
    if (hit) {
      const key = `${hit.id}:${stroke.color || '#e11d48'}`;
      if (!seen.has(key)) {
        seen.add(key);
        redlines.push({
          cardId: hit.id,
          cardTitle: hit.title || hit.id,
          color: stroke.color || '#e11d48',
        });
      }
    }
  }

  const allThreads = board.threads || [];
  const openThreads = allThreads
    .filter((t) => (t.status || 'open') === 'open')
    .map((t) => ({
      id: t.id,
      title: t.title || '',
      status: 'open',
      anchor: t.anchor,
      context: resolveThreadAnchorContext(board, t.anchor),
      updatedAt: t.updatedAt,
      messages: t.messages || [],
    }));
  const resolvedThreads = allThreads
    .filter((t) => t.status === 'resolved')
    .map((t) => ({
      id: t.id,
      title: t.title || (t.messages?.[0]?.text || '').slice(0, 60),
      status: 'resolved',
      anchor: t.anchor,
      messageCount: (t.messages || []).length,
      updatedAt: t.updatedAt,
    }));

  return {
    id: board.id,
    title: board.title || board.id,
    updatedAt: board.updatedAt || null,
    groundTile: board.groundTile || null,
    rendering: board.rendering || null,
    counts: {
      sections: sections.length,
      cards: cards.length,
      arrows: (board.arrows || []).length,
      strokes: (board.strokes || []).length,
      threadsOpen: openThreads.length,
      threadsResolved: resolvedThreads.length,
    },
    sections,
    cards,
    arrows: board.arrows || [],
    redlines,
    threads: openThreads,
    resolvedThreads,
  };
}

function overlapsAny(cards, x, y, w, h) {
  return cards.some(
    (c) =>
      c.type !== 'section' &&
      x < c.x + c.w + 16 &&
      x + w + 16 > c.x &&
      y < c.y + c.h + 16 &&
      y + h + 16 > c.y
  );
}

export function resolveAutoPosition(board, { sectionId, targetCardId, w = 260, h = 155 } = {}) {
  const cards = board.cards || [];

  if (targetCardId) {
    const target = cards.find((c) => c.id === targetCardId);
    if (target) {
      const x = Math.round(target.x + target.w + 28);
      let y = Math.round(target.y);
      let tries = 0;
      while (overlapsAny(cards, x, y, w, h) && tries < 10) {
        y += h + 20;
        tries += 1;
      }
      return { x, y };
    }
  }

  if (sectionId) {
    const sec = cards.find((c) => c.type === 'section' && c.id === sectionId);
    if (sec) {
      let x = Math.round(sec.x + 24);
      let y = Math.round(sec.y + 72);
      for (let row = 0; row < 12; row += 1) {
        for (let col = 0; col < 6; col += 1) {
          const cx = Math.round(sec.x + 24 + col * (w + 20));
          const cy = Math.round(sec.y + 72 + row * (h + 20));
          if (cx + w <= sec.x + sec.w - 16 && !overlapsAny(cards, cx, cy, w, h)) {
            return { x: cx, y: cy };
          }
        }
      }
      return { x, y };
    }
  }

  let maxY = 80;
  for (const c of cards) {
    maxY = Math.max(maxY, c.y + c.h);
  }
  return { x: 100, y: Math.round(maxY + 40) };
}

export function addCardToBoard(board, input) {
  const type = input.type || 'note';
  const defaultW = type === 'section' ? 860 : type === 'note' ? 260 : 280;
  const defaultH = type === 'section' ? 480 : type === 'note' ? 155 : 240;
  const w = Number(input.w || defaultW);
  const h = Number(input.h || defaultH);

  const hasExplicitPos = typeof input.x === 'number' && typeof input.y === 'number';
  const pos = hasExplicitPos
    ? { x: Math.round(input.x), y: Math.round(input.y) }
    : resolveAutoPosition(board, {
        sectionId: input.sectionId,
        targetCardId: input.targetCardId,
        w,
        h,
      });

  const prefix =
    type === 'section' ? 'sec' : type === 'sprite' ? 'spr' : type === 'image' ? 'img' : 'note';

  const card = {
    id: input.id || uid(prefix),
    type,
    x: pos.x,
    y: pos.y,
    w,
    h,
    title: input.title || '',
  };

  if (type === 'note') {
    card.role = input.role || 'agent';
    card.text = input.text || '';
  } else if (type === 'section') {
    if (input.shortTitle) card.shortTitle = input.shortTitle;
    if (input.subtitle) card.subtitle = input.subtitle;
  } else if (type === 'image') {
    card.src = input.src || '';
    card.bg = input.bg || 'dark';
    if (input.rendering) card.rendering = input.rendering;
    if (input.caption) card.caption = input.caption;
  } else if (type === 'sprite') {
    card.src = input.src || '';
    card.cellW = Number(input.cellW || 64);
    card.cellH = Number(input.cellH || 64);
    if (input.frames) card.frames = Number(input.frames);
    if (input.rows) card.rows = Number(input.rows);
    card.row = Number(input.row || 0);
    card.fps = Number(input.fps || 8);
    card.bg = input.bg || (board.groundTile ? 'ground' : 'checker');
    card.rendering = input.rendering || 'pixel';
    if (input.caption) card.caption = input.caption;
  }

  board.cards.push(card);

  let arrow = null;
  if (input.targetCardId && board.cards.some((c) => c.id === input.targetCardId)) {
    arrow = {
      id: uid('arr'),
      from: card.id,
      to: input.targetCardId,
      label: input.arrowLabel || '',
      dashed: input.arrowDashed !== false,
    };
    board.arrows.push(arrow);
  }

  return { board, card, arrow };
}

export function patchCardInBoard(board, cardId, patch) {
  const idx = board.cards.findIndex((c) => c.id === cardId);
  if (idx === -1) return null;
  const forbidden = new Set(['id']);
  const clean = {};
  for (const [k, v] of Object.entries(patch || {})) {
    if (!forbidden.has(k) && v !== undefined) clean[k] = v;
  }
  const updated = { ...board.cards[idx], ...clean };
  board.cards[idx] = updated;
  return { board, card: updated };
}

export function deleteCardFromBoard(board, cardId) {
  const before = board.cards.length;
  board.cards = board.cards.filter((c) => c.id !== cardId);
  if (board.cards.length === before) return null;
  board.arrows = board.arrows.filter((a) => a.from !== cardId && a.to !== cardId);
  board.threads = (board.threads || []).filter(
    (t) => !(t.anchor?.type === 'card' && t.anchor.cardId === cardId)
  );
  return { board, cardId };
}

export function addArrowToBoard(board, input) {
  if (!input.from || !input.to) throw new Error('Arrow requires "from" and "to" card IDs');
  const arrow = {
    id: input.id || uid('arr'),
    from: input.from,
    to: input.to,
    label: input.label || '',
    color: input.color || undefined,
    dashed: Boolean(input.dashed),
  };
  board.arrows.push(arrow);
  return { board, arrow };
}

export function deleteArrowFromBoard(board, arrowId) {
  const before = board.arrows.length;
  board.arrows = board.arrows.filter((a) => a.id !== arrowId);
  if (board.arrows.length === before) return null;
  return { board, arrowId };
}

export function resolveThreadAnchorContext(board, anchor) {
  const cards = board.cards || [];
  if (anchor?.type === 'card') {
    const card = cards.find((c) => c.id === anchor.cardId);
    if (!card) return { sectionTitle: 'Geral', card: null };
    const sec = findSectionFor(board, card.x, card.y);
    return {
      sectionId: sec?.id || null,
      sectionTitle: sec?.title || 'Geral',
      card: {
        id: card.id,
        type: card.type,
        title: card.title || card.id,
        src: card.src || undefined,
        caption: card.caption || undefined,
      },
    };
  }
  if (anchor?.type === 'point') {
    const sec = findSectionFor(board, anchor.x, anchor.y);
    const hitCard = cards.find(
      (c) =>
        c.type !== 'section' &&
        anchor.x >= c.x &&
        anchor.x <= c.x + c.w &&
        anchor.y >= c.y &&
        anchor.y <= c.y + c.h
    );
    return {
      sectionId: sec?.id || null,
      sectionTitle: sec?.title || 'Geral',
      point: { x: anchor.x, y: anchor.y },
      card: hitCard
        ? {
            id: hitCard.id,
            type: hitCard.type,
            title: hitCard.title || hitCard.id,
            src: hitCard.src || undefined,
            caption: hitCard.caption || undefined,
          }
        : null,
    };
  }
  return { sectionTitle: 'Geral', card: null };
}

function normalizeThreadAnchor(board, input) {
  if (input.anchor?.type === 'card' && input.anchor.cardId) {
    return { type: 'card', cardId: String(input.anchor.cardId) };
  }
  if (
    input.anchor?.type === 'point' &&
    typeof input.anchor.x === 'number' &&
    typeof input.anchor.y === 'number'
  ) {
    return { type: 'point', x: Math.round(input.anchor.x), y: Math.round(input.anchor.y) };
  }
  if (input.cardId) {
    return { type: 'card', cardId: String(input.cardId) };
  }
  if (typeof input.x === 'number' && typeof input.y === 'number') {
    return { type: 'point', x: Math.round(input.x), y: Math.round(input.y) };
  }
  const pos = resolveAutoPosition(board, { sectionId: input.sectionId, w: 40, h: 40 });
  return { type: 'point', x: pos.x, y: pos.y };
}

export function addThreadToBoard(board, input, defaultAuthor = 'Human') {
  const text = String(input.text || '').trim();
  if (!text) throw new Error('Thread requires non-empty "text"');
  if (!board.threads) board.threads = [];

  const anchor = normalizeThreadAnchor(board, input);
  if (anchor.type === 'card' && !(board.cards || []).some((c) => c.id === anchor.cardId)) {
    throw new Error(`Card '${anchor.cardId}' not found`);
  }

  const now = new Date().toISOString();
  const role = input.role === 'agent' ? 'agent' : 'human';
  const author =
    String(input.author || '').trim() || (role === 'agent' ? 'Agente' : defaultAuthor);

  const message = {
    id: uid('msg'),
    author,
    role,
    text,
    createdAt: now,
  };

  const thread = {
    id: input.id || uid('thr'),
    title: String(input.title || '').trim(),
    status: 'open',
    anchor,
    messages: [message],
    createdAt: now,
    updatedAt: now,
  };

  board.threads.push(thread);
  return { board, thread, message };
}

export function addThreadMessageToBoard(board, threadId, input, defaultAuthor = 'Human') {
  const text = String(input.text || '').trim();
  if (!text) throw new Error('Message requires non-empty "text"');
  if (!board.threads) board.threads = [];

  const thread = board.threads.find((t) => t.id === threadId);
  if (!thread) return null;

  const now = new Date().toISOString();
  const role = input.role === 'agent' ? 'agent' : 'human';
  const author =
    String(input.author || '').trim() || (role === 'agent' ? 'Agente' : defaultAuthor);

  const message = {
    id: uid('msg'),
    author,
    role,
    text,
    createdAt: now,
  };

  if (!thread.messages) thread.messages = [];
  thread.messages.push(message);
  thread.updatedAt = now;
  if (thread.status === 'resolved' && input.reopen !== false) {
    thread.status = 'open';
  }

  return { board, thread, message };
}

export function patchThreadInBoard(board, threadId, patch) {
  if (!board.threads) board.threads = [];
  const idx = board.threads.findIndex((t) => t.id === threadId);
  if (idx === -1) return null;

  const current = board.threads[idx];
  const updated = { ...current };
  if (typeof patch?.title === 'string') updated.title = patch.title.trim();
  if (patch?.status === 'open' || patch?.status === 'resolved') {
    updated.status = patch.status;
  }
  if (patch?.anchor) {
    updated.anchor = normalizeThreadAnchor(board, { anchor: patch.anchor });
  }
  updated.updatedAt = new Date().toISOString();

  board.threads[idx] = updated;
  return { board, thread: updated };
}

export function deleteThreadFromBoard(board, threadId) {
  if (!board.threads) board.threads = [];
  const before = board.threads.length;
  board.threads = board.threads.filter((t) => t.id !== threadId);
  if (board.threads.length === before) return null;
  return { board, threadId };
}
