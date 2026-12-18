import { useFrameboardStore } from '../../store/useFrameboardStore';
import type { Arrow, BoardCardData } from '../../types/board';

const EMPTY_CARDS: BoardCardData[] = [];
const EMPTY_ARROWS: Arrow[] = [];

export function ArrowsLayer() {
  const cards = useFrameboardStore((s) => s.board?.cards ?? EMPTY_CARDS);
  const arrows = useFrameboardStore((s) => s.board?.arrows ?? EMPTY_ARROWS);
  const tool = useFrameboardStore((s) => s.tool);
  const deleteArrow = useFrameboardStore((s) => s.deleteArrow);

  const byId = new Map(cards.map((c) => [c.id, c]));
  const isEraser = tool === 'eraser';

  return (
    <svg
      className={`absolute top-0 left-0 h-px w-px overflow-visible ${
        isEraser ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <defs>
        <marker
          id="fb-arrowhead"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="#7c3aed" />
        </marker>
      </defs>

      {arrows.map((arr) => {
        const a = byId.get(arr.from);
        const b = byId.get(arr.to);
        if (!a || !b) return null;

        const ax = a.x + a.w / 2;
        const ay = a.y + a.h / 2;
        const bx = b.x + b.w / 2;
        const by = b.y + b.h / 2;
        const dx = bx - ax;
        const dy = by - ay;

        const sx = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? a.x + a.w : a.x) : ax;
        const sy = Math.abs(dx) > Math.abs(dy) ? ay : dy > 0 ? a.y + a.h : a.y;
        const ex = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? b.x : b.x + b.w) : bx;
        const ey = Math.abs(dx) > Math.abs(dy) ? by : dy > 0 ? b.y : b.y + b.h;

        const cx1 = sx + (ex - sx) * 0.45;
        const cy1 = sy;
        const cx2 = ex - (ex - sx) * 0.45;
        const cy2 = ey;

        return (
          <g key={arr.id}>
            <path
              d={`M ${sx} ${sy} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${ex} ${ey}`}
              fill="none"
              stroke={arr.color || '#7c3aed'}
              strokeWidth={2.5}
              strokeDasharray={arr.dashed ? '6 5' : undefined}
              markerEnd="url(#fb-arrowhead)"
              className={isEraser ? 'cursor-pointer hover:stroke-rose-500' : ''}
              onClick={(e) => {
                if (!isEraser) return;
                e.stopPropagation();
                deleteArrow(arr.id);
              }}
            />
            {arr.label && (
              <text
                x={(sx + ex) / 2}
                y={(sy + ey) / 2 - 8}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill={arr.color || '#7c3aed'}
              >
                {arr.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
