// All positions and foot contacts use pixels in the original painting.
export const roomSize = { width: 1672, height: 941 };
export const depthProjection = .5;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const perspective = y => 1 + (y - 847) * .00065;
export const figureScale = y => roomSize.height / 960 * perspective(y);
export const mix = (a, b, t) => a + (b - a) * t;

// The deepest accessible flagstone at each x, tracing the chair, tank and cabinet.
const backEdge = [
  [300, 888], [385, 862], [440, 776], [476, 671], [514, 630], [548, 677],
  [575, 773], [619, 828], [706, 852], [852, 863], [963, 852], [1086, 816],
  [1115, 735], [1150, 617], [1188, 598], [1225, 639], [1280, 748],
  [1336, 803], [1390, 846], [1465, 889]
];
const frontEdge = 910;

export function backOfFloor(x) {
  for (let i = 1; i < backEdge.length; i++) {
    const [right, height] = backEdge[i];
    if (x <= right) {
      const [left, prev] = backEdge[i - 1];
      return mix(prev, height, clamp((x - left) / (right - left), 0, 1));
    }
  }
  return backEdge[backEdge.length - 1][1];
}

// Trace the same floor for the body, its coast and the next footfall.
// Scale back a step that slides along a steep boundary so the detour
// does not give the wizard extra speed.
export function onFloor(from, dx, dy, budget) {
  const x = clamp(from.x + dx, 300, 1465);
  const y = clamp(from.y + dy, backOfFloor(x), frontEdge);
  const distance = Math.hypot(x - from.x, (y - from.y) / depthProjection);
  if (distance <= budget) return { x, y };
  // A corner between two slopes can still cut across the shortened path.
  let ratio = budget / distance;
  let low = 0, high = ratio;
  for (let i = 0; i < 10; i++) {
    const nx = mix(from.x, x, ratio);
    const ny = Math.max(mix(from.y, y, ratio), backOfFloor(nx));
    if (Math.hypot(nx - from.x, (ny - from.y) / depthProjection) <= budget + 1e-8) {
      if (!i) return { x: nx, y: ny };
      low = ratio;
    } else {
      high = ratio;
    }
    ratio = (low + high) / 2;
  }
  const nx = mix(from.x, x, low);
  return { x: nx, y: Math.max(mix(from.y, y, low), backOfFloor(nx)) };
}
