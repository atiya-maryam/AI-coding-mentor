import test from "node:test";
import assert from "node:assert/strict";
import { overlapArea, place, type Box } from "../lib/companion-place";

const viewport = { w: 1280, h: 800 };
const inside = (s: { x: number; y: number; size: number }, m = 8) =>
  s.x >= m && s.y >= m && s.x + s.size <= viewport.w - m && s.y + s.size <= viewport.h - m;

test("overlap area is zero for touching or separate boxes", () => {
  assert.equal(overlapArea({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }), 0);
  assert.equal(overlapArea({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }), 25);
});

test("sits beside the active line without covering any code text", () => {
  const editor: Box = { x: 600, y: 100, w: 640, h: 300 };
  const lines: Box[] = [
    { x: 640, y: 110, w: 220, h: 24 },
    { x: 640, y: 134, w: 300, h: 24 },
    { x: 640, y: 158, w: 40, h: 24 },
  ];
  const spot = place({ anchor: editor, point: { x: 940, y: 146 }, obstacles: lines, viewport, sizes: [128] });
  assert.ok(spot);
  assert.ok(inside(spot));
  const box = { x: spot.x, y: spot.y, w: spot.size, h: spot.size };
  assert.equal(lines.every((l) => overlapArea(box, l) === 0), true);
  // Close to the caret: within two robot sizes.
  assert.ok(Math.hypot(spot.x + 64 - 940, spot.y + 64 - 146) < 256);
});

test("never covers obstacles, and falls back to a smaller size, then to null", () => {
  const anchor: Box = { x: 100, y: 100, w: 400, h: 60 };
  // Only a 90×80 gap to the left of the anchor is free: too small for 128, fine for 60.
  const blocked: Box[] = [
    { x: 0, y: 0, w: 1280, h: 80 },
    { x: 90, y: 0, w: 1190, h: 800 },
    { x: 0, y: 160, w: 90, h: 640 },
  ];
  const small = place({ anchor, point: { x: 120, y: 120 }, obstacles: blocked, viewport, sizes: [128, 60] });
  assert.deepEqual(small, { x: 24, y: 90, size: 60 });
  const none = place({ anchor, point: { x: 120, y: 120 }, obstacles: [{ x: 0, y: 0, w: 1280, h: 800 }], viewport, sizes: [128, 60] });
  assert.equal(none, null);
});

test("stays inside the viewport even when the work is at the edge", () => {
  const anchor: Box = { x: 1100, y: 700, w: 170, h: 90 };
  const spot = place({ anchor, point: { x: 1270, y: 790 }, obstacles: [anchor], viewport, sizes: [128] });
  assert.ok(spot && inside(spot));
  assert.equal(overlapArea({ x: spot.x, y: spot.y, w: 128, h: 128 }, anchor), 0);
});

test("prefers staying put when two spots are equally good", () => {
  // A field in a horizontal band: the left and right spots are equally close.
  const anchor: Box = { x: 400, y: 300, w: 200, h: 40 };
  const band = [anchor, { x: 0, y: 0, w: 1280, h: 284 }, { x: 0, y: 356, w: 1280, h: 444 }];
  const args = { anchor, point: { x: 500, y: 320 }, obstacles: band, viewport, sizes: [60] };
  assert.deepEqual(place({ ...args, current: { x: 616, y: 290 } }), { x: 616, y: 290, size: 60 });
  assert.deepEqual(place({ ...args, current: { x: 324, y: 290 } }), { x: 324, y: 290, size: 60 });
});
