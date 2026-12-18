export type RenderingMode = 'smooth' | 'pixel';
export type CardBg = 'dark' | 'ground' | 'checker' | 'light';
export type NoteRole = 'human' | 'agent' | 'todo' | 'decision';
export type ToolType = 'select' | 'pan' | 'pen' | 'arrow' | 'eraser' | 'comment';
export type ThemeMode = 'light' | 'dark';
export type ThreadRole = 'human' | 'agent';
export type ThreadStatus = 'open' | 'resolved';

export type ThreadAnchor =
  | { type: 'card'; cardId: string }
  | { type: 'point'; x: number; y: number };

export interface ThreadMessage {
  id: string;
  author: string;
  role: ThreadRole;
  text: string;
  createdAt: string;
}

export interface BoardThread {
  id: string;
  title?: string;
  status: ThreadStatus;
  anchor: ThreadAnchor;
  messages: ThreadMessage[];
  createdAt: string;
  updatedAt: string;
}

export type SessionConnectionState = 'waiting' | 'connected' | 'busy';

export interface SessionInfo {
  code: string;
  boardId: string;
  state: SessionConnectionState;
  pendingCount: number;
  connectedAt: string | null;
  lastActivityAt: string | null;
}

export interface AppConfig {
  title: string;
  author: string;
  boardsDir: string;
  assetsDirs: string[];
  defaultRendering: RenderingMode;
  autoDetectSpritesheet: boolean;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface BaseCard {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  title?: string;
  caption?: string;
}

export interface SectionCard extends BaseCard {
  type: 'section';
  shortTitle?: string;
  subtitle?: string;
}

export interface NoteCard extends BaseCard {
  type: 'note';
  role?: NoteRole;
  text?: string;
}

export interface ImageCard extends BaseCard {
  type: 'image';
  src: string;
  bg?: CardBg;
  rendering?: RenderingMode;
}

export interface SpriteCard extends BaseCard {
  type: 'sprite';
  src: string;
  cellW?: number;
  cellH?: number;
  frames?: number;
  rows?: number;
  row?: number;
  fps?: number;
  speed?: number;
  bg?: CardBg;
  rendering?: RenderingMode;
}

export type BoardCardData = SectionCard | NoteCard | ImageCard | SpriteCard;

export interface Arrow {
  id: string;
  from: string;
  to: string;
  label?: string;
  color?: string;
  dashed?: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  id: string;
  color?: string;
  width?: number;
  points: Point[];
}

export interface Board {
  id: string;
  title?: string;
  description?: string;
  groundTile?: string;
  rendering?: RenderingMode;
  updatedAt?: string;
  viewport: Viewport;
  cards: BoardCardData[];
  arrows: Arrow[];
  strokes: Stroke[];
  threads: BoardThread[];
}

export interface BoardSummary {
  id: string;
  title: string;
  updatedAt: string | null;
  cardCount: number;
}

export interface ProjectAsset {
  path: string;
  name: string;
  size: { width: number; height: number } | null;
}

export interface ExportResult {
  ok: boolean;
  contextPath: string;
  boardPath: string;
}
