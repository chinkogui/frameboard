import {
  addArrowToBoard,
  addCardToBoard,
  buildBoardSummary,
  deleteArrowFromBoard,
  deleteCardFromBoard,
  patchCardInBoard,
  readBoard,
  writeBoard,
} from './boardOps.mjs';

function parseFlags(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positionals.push(token);
    }
  }
  return { positionals, flags };
}

function toNum(v) {
  if (v === undefined || v === true) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

async function tryApi(port, method, apiPath, body) {
  const url = `http://127.0.0.1:${port}${apiPath}`;
  try {
    const res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(1500),
    });
    if (res.headers.get('x-frameboard') !== '1') {
      return { live: false, data: null };
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return { live: true, data };
  } catch (err) {
    const combined = [err?.name, err?.code, err?.cause?.code, err?.message]
      .filter(Boolean)
      .join(' ');
    if (
      combined.includes('ECONNREFUSED') ||
      combined.includes('fetch failed') ||
      combined.includes('TimeoutError') ||
      combined.includes('AbortError') ||
      combined.includes('aborted')
    ) {
      return { live: false, data: null };
    }
    throw err;
  }
}

export async function runSubcommand(command, restArgv, config) {
  const { positionals, flags } = parseFlags(restArgv);

  if (command === 'summary') {
    const boardId = positionals[0];
    if (!boardId) throw new Error('Usage: frameboard summary <boardId>');
    const api = await tryApi(config.port, 'GET', `/api/boards/${encodeURIComponent(boardId)}/summary`);
    if (api.live) {
      console.log(JSON.stringify(api.data, null, 2));
      return;
    }
    const board = await readBoard(config, boardId);
    console.log(JSON.stringify(buildBoardSummary(board), null, 2));
    return;
  }

  if (command === 'note') {
    const action = positionals[0];
    const boardId = positionals[1];
    if (action !== 'add' || !boardId) {
      throw new Error(
        'Usage: frameboard note add <boardId> --title "..." --text "..." [--role agent|decision|todo|human] [--section <secId>] [--target <cardId>]'
      );
    }
    const payload = {
      type: 'note',
      role: flags.role || 'agent',
      title: flags.title || '',
      text: flags.text || '',
      sectionId: flags.section,
      targetCardId: flags.target,
      arrowLabel: flags['arrow-label'],
      x: toNum(flags.x),
      y: toNum(flags.y),
      w: toNum(flags.w),
      h: toNum(flags.h),
    };
    const api = await tryApi(
      config.port,
      'POST',
      `/api/boards/${encodeURIComponent(boardId)}/cards`,
      payload
    );
    if (api.live) {
      console.log(JSON.stringify({ mode: 'live', ...api.data }, null, 2));
      return;
    }
    const board = await readBoard(config, boardId);
    const result = addCardToBoard(board, payload);
    await writeBoard(config, result.board);
    console.log(JSON.stringify({ mode: 'offline', ok: true, card: result.card, arrow: result.arrow }, null, 2));
    return;
  }

  if (command === 'card') {
    const action = positionals[0];
    const boardId = positionals[1];

    if (action === 'add' && boardId) {
      const payload = {
        type: flags.type || 'note',
        role: flags.role,
        title: flags.title || '',
        shortTitle: flags['short-title'],
        subtitle: flags.subtitle,
        text: flags.text,
        src: flags.src,
        caption: flags.caption,
        bg: flags.bg,
        rendering: flags.rendering,
        cellW: toNum(flags['cell-w']),
        cellH: toNum(flags['cell-h']),
        frames: toNum(flags.frames),
        rows: toNum(flags.rows),
        fps: toNum(flags.fps),
        sectionId: flags.section,
        targetCardId: flags.target,
        arrowLabel: flags['arrow-label'],
        x: toNum(flags.x),
        y: toNum(flags.y),
        w: toNum(flags.w),
        h: toNum(flags.h),
      };
      const api = await tryApi(
        config.port,
        'POST',
        `/api/boards/${encodeURIComponent(boardId)}/cards`,
        payload
      );
      if (api.live) {
        console.log(JSON.stringify({ mode: 'live', ...api.data }, null, 2));
        return;
      }
      const board = await readBoard(config, boardId);
      const result = addCardToBoard(board, payload);
      await writeBoard(config, result.board);
      console.log(JSON.stringify({ mode: 'offline', ok: true, card: result.card, arrow: result.arrow }, null, 2));
      return;
    }

    if (action === 'patch' && boardId && positionals[2]) {
      const cardId = positionals[2];
      const patch = {
        title: flags.title,
        text: flags.text,
        caption: flags.caption,
        role: flags.role,
        bg: flags.bg,
        rendering: flags.rendering,
        x: toNum(flags.x),
        y: toNum(flags.y),
        w: toNum(flags.w),
        h: toNum(flags.h),
      };
      const api = await tryApi(
        config.port,
        'PATCH',
        `/api/boards/${encodeURIComponent(boardId)}/cards/${encodeURIComponent(cardId)}`,
        patch
      );
      if (api.live) {
        console.log(JSON.stringify({ mode: 'live', ...api.data }, null, 2));
        return;
      }
      const board = await readBoard(config, boardId);
      const result = patchCardInBoard(board, cardId, patch);
      if (!result) throw new Error(`Card '${cardId}' not found`);
      await writeBoard(config, result.board);
      console.log(JSON.stringify({ mode: 'offline', ok: true, card: result.card }, null, 2));
      return;
    }

    if (action === 'delete' && boardId && positionals[2]) {
      const cardId = positionals[2];
      const api = await tryApi(
        config.port,
        'DELETE',
        `/api/boards/${encodeURIComponent(boardId)}/cards/${encodeURIComponent(cardId)}`
      );
      if (api.live) {
        console.log(JSON.stringify({ mode: 'live', ...api.data }, null, 2));
        return;
      }
      const board = await readBoard(config, boardId);
      const result = deleteCardFromBoard(board, cardId);
      if (!result) throw new Error(`Card '${cardId}' not found`);
      await writeBoard(config, result.board);
      console.log(JSON.stringify({ mode: 'offline', ok: true, cardId }, null, 2));
      return;
    }

    throw new Error('Usage: frameboard card <add|patch|delete> <boardId> [cardId] [flags]');
  }

  if (command === 'arrow') {
    const action = positionals[0];
    const boardId = positionals[1];

    if (action === 'add' && boardId) {
      const payload = {
        from: flags.from,
        to: flags.to,
        label: flags.label || '',
        color: flags.color,
        dashed: Boolean(flags.dashed),
      };
      const api = await tryApi(
        config.port,
        'POST',
        `/api/boards/${encodeURIComponent(boardId)}/arrows`,
        payload
      );
      if (api.live) {
        console.log(JSON.stringify({ mode: 'live', ...api.data }, null, 2));
        return;
      }
      const board = await readBoard(config, boardId);
      const result = addArrowToBoard(board, payload);
      await writeBoard(config, result.board);
      console.log(JSON.stringify({ mode: 'offline', ok: true, arrow: result.arrow }, null, 2));
      return;
    }

    if (action === 'delete' && boardId && positionals[2]) {
      const arrowId = positionals[2];
      const api = await tryApi(
        config.port,
        'DELETE',
        `/api/boards/${encodeURIComponent(boardId)}/arrows/${encodeURIComponent(arrowId)}`
      );
      if (api.live) {
        console.log(JSON.stringify({ mode: 'live', ...api.data }, null, 2));
        return;
      }
      const board = await readBoard(config, boardId);
      const result = deleteArrowFromBoard(board, arrowId);
      if (!result) throw new Error(`Arrow '${arrowId}' not found`);
      await writeBoard(config, result.board);
      console.log(JSON.stringify({ mode: 'offline', ok: true, arrowId }, null, 2));
      return;
    }

    throw new Error('Usage: frameboard arrow <add|delete> <boardId> [arrowId] [flags]');
  }

  throw new Error(`Unknown command: ${command}`);
}
