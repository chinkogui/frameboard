import type {
  AppConfig,
  Board,
  BoardSummary,
  ExportResult,
  ProjectAsset,
} from '../types/board';

export function resolveRepoUrl(src: string): string {
  if (!src) return '';
  if (src.startsWith('/') || src.startsWith('http://') || src.startsWith('https://')) {
    return src;
  }
  return `/repo/${src}`;
}

export async function fetchConfig(): Promise<AppConfig> {
  const res = await fetch('/api/config');
  if (!res.ok) throw new Error('Failed to load config');
  return res.json() as Promise<AppConfig>;
}

export async function fetchBoards(): Promise<BoardSummary[]> {
  const res = await fetch('/api/boards');
  if (!res.ok) throw new Error('Failed to list boards');
  const data = (await res.json()) as { boards: BoardSummary[] };
  return data.boards || [];
}

export async function fetchBoard(id: string): Promise<Board> {
  const res = await fetch(`/api/boards/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`Failed to load board '${id}'`);
  return res.json() as Promise<Board>;
}

export async function createBoardApi(id: string, title: string): Promise<Board> {
  const res = await fetch('/api/boards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, title }),
  });
  if (!res.ok) throw new Error('Failed to create board');
  return res.json() as Promise<Board>;
}

export async function saveBoardApi(board: Board): Promise<{ ok: boolean; updatedAt: string }> {
  const res = await fetch(`/api/boards/${encodeURIComponent(board.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(board),
  });
  if (!res.ok) throw new Error('Failed to save board');
  return res.json() as Promise<{ ok: boolean; updatedAt: string }>;
}

export async function exportBoardApi(board: Board): Promise<ExportResult> {
  const res = await fetch(`/api/boards/${encodeURIComponent(board.id)}/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ board }),
  });
  if (!res.ok) throw new Error('Failed to export board');
  return res.json() as Promise<ExportResult>;
}

export async function fetchAssets(): Promise<ProjectAsset[]> {
  const res = await fetch('/api/assets');
  if (!res.ok) throw new Error('Failed to fetch assets');
  const data = (await res.json()) as { assets: ProjectAsset[] };
  return data.assets || [];
}
