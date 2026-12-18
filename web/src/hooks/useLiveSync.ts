import { useEffect } from 'react';
import { useFrameboardStore } from '../store/useFrameboardStore';
import type { Arrow, BoardCardData, BoardThread, SessionInfo } from '../types/board';

export function useLiveSync() {
  useEffect(() => {
    const es = new EventSource('/api/events');

    es.addEventListener('card:added', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          boardId: string;
          card: BoardCardData;
          arrow?: Arrow | null;
        };
        useFrameboardStore
          .getState()
          .applyRemoteCardAdded(data.boardId, data.card, data.arrow);
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('card:updated', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          boardId: string;
          card: BoardCardData;
        };
        useFrameboardStore.getState().applyRemoteCardUpdated(data.boardId, data.card);
      } catch {
        // ignore
      }
    });

    es.addEventListener('card:deleted', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          boardId: string;
          cardId: string;
        };
        useFrameboardStore.getState().applyRemoteCardDeleted(data.boardId, data.cardId);
      } catch {
        // ignore
      }
    });

    es.addEventListener('arrow:added', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          boardId: string;
          arrow: Arrow;
        };
        useFrameboardStore.getState().applyRemoteArrowAdded(data.boardId, data.arrow);
      } catch {
        // ignore
      }
    });

    es.addEventListener('arrow:deleted', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          boardId: string;
          arrowId: string;
        };
        useFrameboardStore.getState().applyRemoteArrowDeleted(data.boardId, data.arrowId);
      } catch {
        // ignore
      }
    });

    es.addEventListener('board:created', () => {
      const currentId = useFrameboardStore.getState().board?.id || null;
      void useFrameboardStore.getState().loadBoardList(currentId);
    });

    es.addEventListener('thread:added', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          boardId: string;
          thread: BoardThread;
        };
        useFrameboardStore.getState().applyRemoteThreadAdded(data.boardId, data.thread);
      } catch {
        // ignore
      }
    });

    es.addEventListener('thread:updated', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          boardId: string;
          thread: BoardThread;
        };
        useFrameboardStore.getState().applyRemoteThreadUpdated(data.boardId, data.thread);
      } catch {
        // ignore
      }
    });

    es.addEventListener('thread:deleted', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          boardId: string;
          threadId: string;
        };
        useFrameboardStore.getState().applyRemoteThreadDeleted(data.boardId, data.threadId);
      } catch {
        // ignore
      }
    });

    es.addEventListener('session:status', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as SessionInfo;
        useFrameboardStore.getState().applyRemoteSessionStatus(data);
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
    };
  }, []);
}
