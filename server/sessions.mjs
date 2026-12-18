const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCode() {
  let out = 'FB-';
  for (let i = 0; i < 4; i += 1) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

export function createSessionHub(onStatusChange = () => {}) {
  const byCode = new Map();
  const byBoard = new Map();
  let nextSeq = 1;

  function serialize(session) {
    let state = 'waiting';
    if (session.waiters.length > 0) {
      state = 'connected';
    } else if (session.hasEverConnected) {
      state = 'busy';
    }
    return {
      code: session.code,
      boardId: session.boardId,
      state,
      pendingCount: session.queue.length,
      connectedAt: session.connectedAt,
      lastActivityAt: session.lastActivityAt,
    };
  }

  function notify(session) {
    onStatusChange(serialize(session));
  }

  function createOrGetSession(boardId, { regenerate = false } = {}) {
    const existingCode = byBoard.get(boardId);
    if (existingCode && !regenerate) {
      const existing = byCode.get(existingCode);
      if (existing) return serialize(existing);
    }

    if (existingCode && regenerate) {
      const old = byCode.get(existingCode);
      if (old) {
        for (const w of old.waiters) {
          if (w.timer) clearTimeout(w.timer);
          w.resolve({ ok: false, closed: true, events: [] });
        }
        old.waiters = [];
        byCode.delete(existingCode);
      }
    }

    let code = generateCode();
    while (byCode.has(code)) code = generateCode();

    const session = {
      code,
      boardId,
      queue: [],
      waiters: [],
      hasEverConnected: false,
      connectedAt: null,
      lastActivityAt: null,
    };

    byCode.set(code, session);
    byBoard.set(boardId, code);
    notify(session);
    return serialize(session);
  }

  function getSession(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    return byCode.get(code) || null;
  }

  function getSessionStatus(rawCode) {
    const session = getSession(rawCode);
    return session ? serialize(session) : null;
  }

  function pushEvent(boardId, eventPayload) {
    const code = byBoard.get(boardId);
    if (!code) return false;
    const session = byCode.get(code);
    if (!session) return false;

    const item = {
      seq: nextSeq++,
      createdAt: new Date().toISOString(),
      ...eventPayload,
    };
    session.lastActivityAt = item.createdAt;

    if (session.waiters.length > 0) {
      const waiter = session.waiters.shift();
      if (waiter.timer) clearTimeout(waiter.timer);
      waiter.resolve({
        ok: true,
        timeout: false,
        session: serialize(session),
        events: [item],
      });
      notify(session);
      return true;
    }

    session.queue.push(item);
    if (session.queue.length > 50) {
      session.queue.shift();
    }
    notify(session);
    return true;
  }

  function waitForEvents(rawCode, { timeoutMs = 0, req } = {}) {
    const session = getSession(rawCode);
    if (!session) return null;

    const now = new Date().toISOString();
    session.hasEverConnected = true;
    session.connectedAt = now;
    session.lastActivityAt = now;

    if (session.queue.length > 0) {
      const events = session.queue.splice(0, session.queue.length);
      notify(session);
      return Promise.resolve({
        ok: true,
        timeout: false,
        session: serialize(session),
        events,
      });
    }

    return new Promise((resolve) => {
      const waiter = { resolve, timer: null };

      const cleanup = () => {
        const idx = session.waiters.indexOf(waiter);
        if (idx !== -1) session.waiters.splice(idx, 1);
        if (waiter.timer) clearTimeout(waiter.timer);
        notify(session);
      };

      if (timeoutMs > 0) {
        waiter.timer = setTimeout(() => {
          cleanup();
          resolve({
            ok: true,
            timeout: true,
            session: serialize(session),
            events: [],
          });
        }, timeoutMs);
      }

      if (req) {
        req.on('close', () => {
          const idx = session.waiters.indexOf(waiter);
          if (idx !== -1) {
            cleanup();
            resolve({ ok: false, aborted: true, events: [] });
          }
        });
      }

      session.waiters.push(waiter);
      notify(session);
    });
  }

  return {
    createOrGetSession,
    getSessionStatus,
    pushEvent,
    waitForEvents,
  };
}
