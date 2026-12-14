import { backOfFloor, clamp, depthProjection, figureScale, mix, onFloor } from "./floor.js";
import { shoe } from "./legs.js";

// Distances on the figure are measured in the original watercolor drawing.
// The room squashes depth on screen, so solve the legs before projecting them.
export const thighLength = 99;
export const shinLength = 99;
export const artUnit = 1 / .76;
const unitAt = y => artUnit * figureScale(y);
const radians = Math.PI / 180;
const directions = {
  // Hip and sole positions registered to the cardinal turning drawings.
  left:  { dx: -1, dz: 0, hipX: [-9,-9], ankleX: [17,-14], z: [-10,0] },
  right: { dx: 1, dz: 0, hipX: [3,3], ankleX: [-23,9], z: [-10,0] },
  front: { dx: 0, dz: 1, hipX: [-20,31], ankleX: [-23,31], z: [-6,0] },
  back:  { dx: 0, dz: -1, hipX: [-21,27], ankleX: [-23,30], z: [0,-6] }
};

// Observed from the University of Essex EZGait side-view treadmill example.
// https://mocap.essex.ac.uk/example_videos/Neutral%20Shoes-Walking-Side-13s.mp4
// Source frames 136–151 at 30 fps, repeated exposures held. Advance by floor
// distance so a slower walk preserves that timing without sliding the soles.
// Travel is between prints. Lift is clearance at the lowest point of the
// shoe. Pitch (free) and roll (support) are positive when the toe points down.
const drawings = [
  { at:  0/16, travel: 0,    lift: 0,  pitch: 12,  roll: -17, knee: 8,  weight: 0,   arm: .94 },
  { at:  1/16, travel: 0,    lift: 0,  pitch: 17,  roll: -10, knee: 14, weight: .18, arm: 1 },
  { at:  2/16, travel: 0,    lift: 0,  pitch: 25,  roll: -3,  knee: 20, weight: .38, arm: .99 },
  { at:  4/16, travel: 0,    lift: 0,  pitch: 44,  roll: 0,   knee: 29, weight: .69, arm: .85 },
  { at:  5/16, travel: 0,    lift: 4,  pitch: 64,  roll: 0,   knee: 28, weight: .82, arm: .72 },
  { at:  7/16, travel: .07,  lift: 10, pitch: 71,  roll: 0,   knee: 24, weight: .98, arm: .44 },
  { at:  8/16, travel: .22,  lift: 10, pitch: 62,  roll: 0,   knee: 18, weight: 1,   arm: .24 },
  { at: 10/16, travel: .40,  lift: 7,  pitch: 45,  roll: 0,   knee: 12, weight: .91, arm: -.12 },
  { at: 11/16, travel: .58,  lift: 6,  pitch: 25,  roll: 5,   knee: 10, weight: .82, arm: -.34 },
  { at: 13/16, travel: .79,  lift: 9,  pitch: 5,   roll: 10,  knee: 10, weight: .54, arm: -.66 },
  { at: 14/16, travel: .91,  lift: 8,  pitch: -10, roll: 10,  knee: 10, weight: .36, arm: -.83 }
];

function footprint(w, index, x, y, atRest = false) {
  const rig = directions[w.facing], unit = unitAt(y);
  // The profile drawings rest with the shoes slightly staggered. On a walk
  // center the step on the pelvis so the trailing leg can push off.
  const ankleX = rig.dx && !atRest ? rig.hipX[index] : rig.ankleX[index];
  return { x: x + ankleX * unit, y: y + rig.z[index] * depthProjection * unit,
    lift: 0, pitch: 0 };
}

function nextPrint(w, index, x, y, distance) {
  const { dx, dy } = w.gait;
  const goal = onFloor({ x, y }, dx * distance, dy * distance, distance);
  return footprint(w, index, goal.x, goal.y);
}

function strideAt(y, effort) {
  return 168 * figureScale(y) * (.4 + .6 * effort);
}

export function beginStride(w, effort) {
  const feet = standingFeet(w);
  const stride = strideAt(w.y, effort);
  const rig = directions[w.facing];
  const ahead = feet.map((foot, i) => {
    const center = footprint(w, i, w.x, w.y);
    return (foot.x - center.x) * rig.dx + (foot.y - center.y) * rig.dz / depthProjection;
  });
  if (ahead[0] !== ahead[1]) w.row = ahead[0] > ahead[1] ? 0 : 1;
  w.phase = 0;
  // Launch at half a stride so the longer B toe can roll before the knee passes.
  w.gait = { x: w.x, y: w.y, feet, from: feet[1 - w.row], starting: true,
    dx: w.dx, dy: w.dy * depthProjection,
    stride: clamp(.5 * stride + ahead[w.row], .34 * stride, stride),
    index: 0, weight: 0, forward: 0, arm: 0, knee: 12 };
}

function expose(w, index, x, y, effort) {
  const g = w.gait, drawing = drawings[index];
  const swing = 1 - w.row, stance = g.feet[w.row];
  const nextStride = strideAt(y, effort);
  const ahead = (1 - drawing.at) * g.stride + nextStride / 2;
  const goal = nextPrint(w, swing, x, y, ahead);

  // The launch starts with the feet together. Reserve the full backswing
  // for subsequent strides, when the trailing heel is already off the floor.
  const amplitude = .55 + .45 * effort;
  const launch = g.starting ? .45 : 1;
  const sign = w.row ? 1 : -1;
  g.index = index;
  g.x = x;
  g.y = y;
  g.weight = sign * drawing.weight * 5;
  g.forward = (6 + 6 * Math.sin(2 * Math.PI * drawing.at)) * effort * launch;
  g.arm = sign * drawing.arm * amplitude * (g.starting ? drawing.at : 1);
  g.knee = mix(10, drawing.knee, amplitude * launch);
  // The supporting foot is already flat when leaving a standing pose.
  const roll = g.starting ? Math.max(0, drawing.roll) : drawing.roll;
  const sideStep = directions[w.facing].dz ? 5 * unitAt(y) * Math.sin(Math.PI * drawing.travel) : 0;
  g.feet = [];
  g.feet[w.row] = { ...stance, pitch: roll * radians * amplitude * launch };
  g.feet[swing] = {
    x: mix(g.from.x, goal.x, drawing.travel) - sign * sideStep,
    y: mix(g.from.y, goal.y, drawing.travel),
    lift: drawing.lift * amplitude * launch,
    pitch: drawing.pitch * radians * amplitude * (drawing.pitch > 0 ? launch : 1)
  };
}

// A wall or the edge of the tank can send the actual path across a planted
// leg. Finish the step before that leg would have to reach back or sideways.
export function needsGather(w, x, y) {
  const g = w.gait;
  const hip = footprint(w, w.row, x, y);
  const stance = g.feet[w.row];
  return Math.hypot(hip.x - stance.x, (hip.y - stance.y) / depthProjection) > 78 * unitAt(y);
}

// The controller runs continuously. Keep the entire drawing,
// including its room position, until travel crosses the next exposure.
// Intersect the exact boundary even if a long refresh spans several cels.
export function stepFeet(w, nx, ny, effort) {
  const g = w.gait, travel = Math.hypot(nx - w.x, (ny - w.y) / depthProjection);
  const dx = (nx - w.x) / travel, dy = (ny - w.y) / travel;
  let remaining = travel;
  while (remaining > 0) {
    const increment = g.starting && g.stride < 70 * figureScale(g.y) ? 2 : 1;
    const nextIndex = g.index + increment;
    const next = drawings[nextIndex]?.at ?? 1;
    const distance = (next - w.phase) * g.stride;
    if (remaining < distance) {
      w.phase += remaining / g.stride;
      return;
    }
    remaining -= distance;
    const x = nx - remaining * dx;
    const y = Math.max(backOfFloor(x), ny - remaining * dy);
    // Steer the free foot gradually when the input or the path bends.
    g.dx = mix(g.dx, dx, .38);
    g.dy = mix(g.dy, dy, .38);
    if (next === 1) {
      // Record the new footprint once. Both contacts stay pinned through load.
      const swing = 1 - w.row;
      g.stride = strideAt(y, effort);
      g.from = g.feet[w.row];
      g.feet[swing] = nextPrint(w, swing, x, y, g.stride / 2);
      w.row = swing;
      g.starting = false;
      w.phase = 0;
      expose(w, 0, x, y, effort);
    } else {
      w.phase = next;
      expose(w, nextIndex, x, y, effort);
    }
  }
}

// A stop can leave the leading foot a little forward. Only bring the
// supporting foot up if it would otherwise be stranded behind the body.
export function stoppingSteps(w, x, y) {
  const g = w.gait, rig = directions[w.facing], unit = unitAt(y);
  const from = g.feet.slice();
  const to = from.map((foot, i) => {
    const center = footprint(w, i, x, y);
    const ahead = ((foot.x - center.x) * rig.dx + (foot.y - center.y) * rig.dz / depthProjection) / unit;
    const support = i === w.row;
    const reach = Math.hypot(foot.x - center.x, (foot.y - center.y) / depthProjection) / unit;
    if ((support && ahead >= -23 && reach < 48) || (g.starting && !g.index && reach < 32)) {
      return { ...foot, lift: 0, pitch: 0 };
    }
    const lead = support ? -10 : clamp(ahead, -7, 25);
    center.x += rig.dx * lead * unit;
    center.y += rig.dz * lead * unit * depthProjection;
    return center;
  });
  const times = from.map((foot, i) => {
    const reach = Math.hypot(to[i].x - foot.x, (to[i].y - foot.y) / depthProjection) / unit;
    if (reach < 2 && !foot.lift) {
      to[i] = { ...foot, pitch: 0 };
      return 0;
    }
    return clamp(.12 + reach * .002, .14, .24);
  });
  return { from, to, times, weight: g.weight, forward: g.forward, arm: g.arm, knee: g.knee, startX: g.x, startY: g.y,
    stance: w.row, duration: Math.max(.14, times[0] + times[1]) };
}

// Expose two or three closing drawings per moving foot. The free foot
// lands before the support foot may lift, even when input reverses.
export function closeFeet(w) {
  const l = w.landing, g = w.gait, first = 1 - l.stance;
  if (l.time >= l.duration) {
    w.row = l.times[l.stance] ? first : l.stance;
    Object.assign(g, { x: l.endX, y: l.endY, weight: 0, forward: 0, arm: 0, knee: 12, feet: l.to });
    return;
  }
  const landed = l.time >= l.times[first];
  const moving = landed ? l.stance : first;
  const start = landed ? l.times[first] : 0;
  const duration = l.times[moving];
  if (!duration) return;
  const count = duration > .18 ? 3 : 2;
  const t = Math.floor((l.time - start) * count / duration) / count;
  const time = start + t * duration, progress = time / l.duration;
  if (!time || l.lastExposure === time) return;
  l.lastExposure = time;
  const brake = 1 - (1 - clamp(time / .16, 0, 1)) ** 2;
  g.x = mix(l.startX, l.endX, brake);
  g.y = Math.max(backOfFloor(g.x), mix(l.startY, l.endY, brake));
  g.weight = mix(l.weight, 0, progress) + (first ? 3 : -3) * Math.sin(Math.PI * progress);
  g.forward = l.forward * (1 - progress);
  g.arm = l.arm * (1 - progress);
  g.knee = mix(l.knee, 14, progress);
  w.row = 1 - moving;
  const from = l.from[moving], to = l.to[moving];
  const arc = Math.sin(Math.PI * t);
  g.feet = [];
  g.feet[w.row] = landed ? l.to[first] : { ...l.from[l.stance], pitch: 0 };
  g.feet[moving] = {
    x: mix(from.x, to.x, t), y: mix(from.y, to.y, t),
    lift: from.lift * (1 - t) + (from.lift ? 3 : 6) * arc,
    pitch: landed ? .14 * arc : from.pitch * (1 - t)
  };
}

// Rotate the whole shoe around the painted heel or toe. The footprint is
// stored in the flat position, so the contact point never travels with the hip.
function ankleAt(foot, g, rig, unit, shoeScale) {
  const pivot = foot.pitch < 0 ? shoe.heel : shoe.toe;
  const sin = Math.sin(foot.pitch), cos = Math.cos(foot.pitch);
  const forward = (pivot * (1 - cos) + shoe.sole * sin) * shoeScale;
  return {
    x: (foot.x - g.x) / unit + rig.dx * forward,
    z: (foot.y - g.y) / (depthProjection * unit) + rig.dz * forward,
    h: foot.lift + (shoe.sole * cos + pivot * sin) * shoeScale
  };
}

// Intersect the two bone-length spheres. The projection of the facing direction
// into the bend plane selects the forward knee, including on a diagonal route.
function kneeJoint(hip, ankle, rig) {
  const x = ankle.x - hip.x, h = ankle.h - hip.h, z = ankle.z - hip.z;
  const d = Math.hypot(x, h, z), ux = x / d, uh = h / d, uz = z / d;
  const along = (thighLength ** 2 - shinLength ** 2 + d * d) / (2 * d);
  const bend = Math.sqrt(Math.max(0, thighLength ** 2 - along * along));
  const dot = rig.dx * ux + rig.dz * uz;
  const px = rig.dx - dot * ux, ph = -dot * uh, pz = rig.dz - dot * uz;
  const n = bend / Math.hypot(px, ph, pz);
  return { x: hip.x + ux * along + px * n, h: hip.h + uh * along + ph * n,
    z: hip.z + uz * along + pz * n };
}

export const projectJoint = p => ({ x: p.x, y: depthProjection * p.z - p.h });

// Register the soles of a compass painting after a turn, or keep the exact
// two footprints from the previous stop if no turn was needed.
function standingFeet(w) {
  return w.gait?.feet ?? [0, 1].map(i => footprint(w, i, w.x, w.y, true));
}

export function gaitPose(w) {
  const feet = standingFeet(w);
  const g = w.gait ?? { x: w.x, y: w.y, knee: 12, weight: 0, forward: 0, arm: 0 };
  const rig = directions[w.facing], unit = unitAt(g.y);
  const swayX = rig.dx ? rig.dx * g.forward : g.weight;
  const swayZ = rig.dx ? .45 * g.weight : rig.dz * g.forward;
  // On the up pose the support heel lifts. Let that ankle carry the pelvis
  // above standing height, without lengthening either leg.
  let hipHeight = Infinity;
  const legs = feet.map((foot, i) => {
    const shoeScale = unitAt(foot.y) / unit;
    const ankle = ankleAt(foot, g, rig, unit, shoeScale);
    const hip = { x: rig.hipX[i] + swayX, z: rig.z[i] + swayZ, h: 0 };
    // Let the support knee yield on loading, then straighten as the body
    // travels over it. Both legs must reach the same pelvis without stretching.
    const angle = (i === w.row ? g.knee : 5) * radians;
    const reach2 = thighLength ** 2 + shinLength ** 2 + 2 * thighLength * shinLength * Math.cos(angle);
    const rise = Math.sqrt(Math.max(0, reach2 - (hip.x - ankle.x) ** 2 - (hip.z - ankle.z) ** 2));
    hipHeight = Math.min(hipHeight, ankle.h + rise);
    const shoeOrigin = projectJoint(ankle);
    // Project the toe or heel onto the floor in the end-on views. The
    // cuff always ends at the actual ankle, even behind a raised heel.
    const edge = (foot.y - g.y) / unit - foot.lift;
    const depth = rig.dz ? Math.max(0, (edge - shoeOrigin.y) / shoeScale - shoe.sole) : 0;
    const sole = rig.dz * foot.pitch < 0 ? depth : 0;
    return { hip, ankle, shoeOrigin, sole, vamp: depth - sole, shoeScale, pitch: foot.pitch, index: i };
  });
  for (const leg of legs) {
    leg.hip.h = hipHeight;
    leg.knee = kneeJoint(leg.hip, leg.ankle, rig);
  }
  return { feet, legs, pelvis: { x: swayX, z: swayZ, h: hipHeight }, weight: g.weight, arm: g.arm };
}
