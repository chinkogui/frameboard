import { useFrameboardStore } from '../../store/useFrameboardStore';
import type { Stroke } from '../../types/board';

const EMPTY_STROKES: Stroke[] = [];

function buildPath(stroke: Stroke): string {
  return stroke.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export function StrokesLayer({ draftStroke }: { draftStroke: Stroke | null }) {
  const strokes = useFrameboardStore((s) => s.board?.strokes ?? EMPTY_STROKES);
  const tool = useFrameboardStore((s) => s.tool);
  const deleteStroke = useFrameboardStore((s) => s.deleteStroke);
  const isEraser = tool === 'eraser';

  return (
    <svg
      className={`absolute top-0 left-0 z-20 h-px w-px overflow-visible ${
        isEraser ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {strokes.map((stroke) => {
        if (!stroke.points || stroke.points.length < 2) return null;
        return (
          <path
            key={stroke.id}
            d={buildPath(stroke)}
            fill="none"
            stroke={stroke.color || '#e11d48'}
            strokeWidth={stroke.width || 4}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.9}
            className={isEraser ? 'cursor-pointer hover:opacity-50' : ''}
            onClick={(e) => {
              if (!isEraser) return;
              e.stopPropagation();
              deleteStroke(stroke.id);
            }}
          />
        );
      })}

      {draftStroke && draftStroke.points.length >= 2 && (
        <path
          d={buildPath(draftStroke)}
          fill="none"
          stroke={draftStroke.color || '#e11d48'}
          strokeWidth={draftStroke.width || 4}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.9}
        />
      )}
    </svg>
  );
}
