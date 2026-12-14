import { backOfFloor, clamp, depthProjection, mix, onFloor, perspective } from "./floor.js";
import { beginStride, closeFeet, needsGather, stepFeet, stoppingSteps } from "./gait.js";

const walkSpeed = 146;
export const headings = { left: -Math.PI / 2, right: Math.PI / 2, back: Math.PI, front: 0 };

// Drawings are numbered clockwise from the front, wrapping at a full turn.
export function bearing(angle, count) {
  const index = Math.round(angle * count / (2 * Math.PI));
  return (index % count + count) % count;
}

export function createWalker() {
  return { x: 1086, y: 847, facing: "study", heading: headings.left,
    phase: 0, row: 0, speed: 0, dx: 0, dy: 0, turn: null, landing: null, gait: null, resting: true };
}

// On focus loss, plant both shoes on the last painted tile without coasting
// or waiting for a background tab to get its next animation frame.
export function stopImmediately(w) {
  if (w.resting && !w.turn) return;
  const { x, y } = w.gait ?? w;
  const facing = ["front", "right", "back", "left"][bearing(w.heading, 4)];
  Object.assign(w, createWalker(), { x, y, facing, heading: headings[facing] });
}

function facingFor(w, x, y) {
  const last = w.turn?.to ?? w.facing;
  const side = last === "left" || last === "right";
  // Keep the current facing when a second key adds a diagonal.
  const horizontal = Math.abs(x) >= Math.abs(y) * (side ? .83 : 1.18);
  return horizontal ? (x < 0 ? "left" : "right") : (y < 0 ? "back" : "front");
}

// Lower the free foot before lifting the former support foot. Each closing
// step finishes on the floor, ready to turn or start another stride.
function land(w, dt) {
  if (!w.landing) {
    const coast = walkSpeed * perspective(w.y) * w.speed * .065;
    const { x: endX, y: endY } = moveOnFloor(w, coast);
    w.landing = { ...stoppingSteps(w, endX, endY), x: w.x, y: w.y, endX, endY,
      speed: w.speed, time: 0 };
  }
  const l = w.landing;
  l.time = Math.min(l.time + dt, l.duration);
  const brake = clamp(l.time / .13, 0, 1);
  w.x = mix(l.x, l.endX, 1 - (1 - brake) ** 2);
  w.y = Math.max(backOfFloor(w.x), mix(l.y, l.endY, 1 - (1 - brake) ** 2));
  w.speed = l.speed * (1 - brake);
  closeFeet(w);
  if (l.time < l.duration) return true;
  w.resting = true;
  w.phase = 0;
  w.landing = null;
  return false;
}

function moveOnFloor(w, budget) {
  return onFloor(w, w.dx * budget, w.dy * budget * depthProjection, budget);
}

function turnToward(w, facing, dt) {
  if (w.facing === "study") w.facing = "left";
  if (!w.turn && w.facing === facing) return false;
  if (w.turn?.to !== facing) {
    const delta = headings[facing] - w.heading;
    const arc = Math.atan2(Math.sin(delta), Math.cos(delta));
    w.turn = { to: facing, from: w.heading, arc, time: 0, duration: .16 + .24 * Math.abs(arc) / Math.PI };
    w.speed = 0;
  }
  const t = w.turn;
  t.time = Math.min(t.duration, t.time + dt);
  const p = t.time / t.duration;
  w.heading = t.from + t.arc * p ** 3 * (10 - 15 * p + 6 * p ** 2);
  // Hold the settled feet until the first distinct turning drawing.
  if (Math.cos(w.heading - headings[w.facing]) < Math.cos(Math.PI / 8)) w.gait = null;
  if (t.time < t.duration) return true;
  w.facing = facing;
  w.turn = null;
  w.phase = 0;
  w.row = 1 - w.row;
  w.resting = true;
  return false;
}

export function advance(w, horizontal, depth, dt) {
  const input = Math.hypot(horizontal, depth);
  const facing = input ? facingFor(w, horizontal, depth) : w.facing;
  if (w.landing || (w.gait && !w.resting && (!input || facing !== w.facing))) {
    return land(w, dt) || Boolean(input);
  }
  if (!input) return w.turn ? turnToward(w, w.turn.to, dt) : false;
  if (turnToward(w, facing, dt)) return true;
  const directionEase = w.speed ? 1 - Math.exp(-dt / .075) : 1;
  w.dx = mix(w.dx, horizontal / input, directionEase);
  w.dy = mix(w.dy, depth / input, directionEase);

  const target = Math.min(1, input);
  w.speed = mix(w.speed, target, 1 - Math.exp(-dt / .095));
  const cadence = 1 - .065 * Math.cos(2 * Math.PI * w.phase);
  const budget = walkSpeed * perspective(w.y) * dt * w.speed * cadence;
  const { x: nx, y: ny } = moveOnFloor(w, budget);
  const travel = Math.hypot(nx - w.x, (ny - w.y) / depthProjection);
  if (travel < .0001 || (w.gait && !w.resting && needsGather(w, nx, ny))) {
    if (w.gait && !w.resting) return land(w, dt);
    w.resting = true;
    w.speed = 0;
    return false;
  }
  if (!w.gait || w.resting) beginStride(w, target);
  stepFeet(w, nx, ny, target);
  w.x = nx;
  w.y = ny;
  w.resting = false;
  return true;
}
