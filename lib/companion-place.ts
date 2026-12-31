export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };
export type Spot = { x: number; y: number; size: number };

export function overlapArea(a: Box, b: Box) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Spots around the anchor, nearest to the point of interest first-ish. */
function candidates(anchor: Box, point: Point, size: number, gap: number): Point[] {
  const cy = point.y - size / 2;
  const cx = point.x - size / 2;
  const right = anchor.x + anchor.w;
  const bottom = anchor.y + anchor.h;
  const list: Point[] = [
    { x: point.x + gap * 2, y: cy }, // just after the caret or text
    { x: right - size - 12, y: cy }, // inside the anchor's empty right edge
    { x: right + gap, y: cy }, // right of the anchor
    { x: anchor.x - gap - size, y: cy }, // left of the anchor
    { x: right - size, y: anchor.y - gap - size }, // above, right aligned
    { x: cx, y: anchor.y - gap - size },
    { x: right - size, y: bottom + gap }, // below, right aligned
    { x: cx, y: bottom + gap },
  ];
  for (const k of [-1, 1, -2, 2, -3, 3]) {
    const y = cy + k * size * 0.7;
    list.push({ x: point.x + gap * 2, y }, { x: right - size - 12, y }, { x: right + gap, y }, { x: anchor.x - gap - size, y });
  }
  return list;
}

/**
 * Finds a spot for the companion near `point` that overlaps none of `obstacles`
 * (already padded by the caller) and stays inside `viewport`. Tries each size in order.
 * Returns null when nothing fits, so the caller can dock the companion instead.
 */
export function place(opts: {
  anchor: Box;
  point: Point;
  obstacles: Box[];
  viewport: { w: number; h: number };
  sizes: number[];
  current?: Point | null;
  margin?: number;
  gap?: number;
}): Spot | null {
  const { anchor, point, obstacles, viewport, sizes, current = null, margin = 8, gap = 16 } = opts;
  for (const size of sizes) {
    let best: { spot: Spot; score: number } | null = null;
    for (const c of candidates(anchor, point, size, gap)) {
      const x = Math.min(Math.max(c.x, margin), viewport.w - size - margin);
      const y = Math.min(Math.max(c.y, margin), viewport.h - size - margin);
      if (viewport.w - size - margin < margin || viewport.h - size - margin < margin) continue;
      const b = { x, y, w: size, h: size };
      if (obstacles.some((o) => overlapArea(b, o) > 0)) continue;
      const center = { x: x + size / 2, y: y + size / 2 };
      // Prefer close to the work, and a little to staying put (less jitter).
      const score = dist(center, point) + (current ? 0.35 * dist({ x, y }, current) : 0);
      if (!best || score < best.score) best = { spot: { x, y, size }, score };
    }
    if (best) return best.spot;
  }
  return null;
}
