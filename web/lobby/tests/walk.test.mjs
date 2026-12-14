import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, createWalker, headings } from "../walk.js";
import { backOfFloor, figureScale, perspective } from "../floor.js";
import { artUnit, gaitPose, projectJoint, shinLength, thighLength } from "../gait.js";
import { shoe } from "../legs.js";

const dt = 1 / 60;

function walk(w, x, y, seconds) {
  for (let i = 0; i < Math.round(seconds / dt); i++) advance(w, x, y, dt);
}

const routes = [["left",-1,0], ["right",1,0], ["back",0,-1], ["front",0,1],
  ["left",-.8,.6], ["front",.55,.82], ["right",.42,.10]];

function walker(facing, dx, dy) {
  return Object.assign(createWalker(), { facing, heading: headings[facing],
    x: dx < -.6 ? 1290 : dx > .6 ? 390 : 1175, y: dy > .7 ? 640 : 909 });
}

const distance = (a, b) => Math.hypot(a.x-b.x, a.h-b.h, a.z-b.z);

function flexion(leg) {
  const reach = distance(leg.hip, leg.ankle);
  return Math.acos((reach ** 2 - thighLength ** 2 - shinLength ** 2) /
    (2 * thighLength * shinLength)) * 180 / Math.PI;
}

function verifyRig(w) {
  const g = w.gait, pose = gaitPose(w), unit = artUnit * figureScale(g.y);
  const forwardX = Math.round(Math.sin(w.heading)), forwardZ = Math.round(Math.cos(w.heading));
  assert(g.feet.some(foot => foot.lift === 0));
  for (const limb of pose.legs) {
    assert(Math.abs(distance(limb.hip, limb.knee) - thighLength) < 1e-8);
    assert(Math.abs(distance(limb.knee, limb.ankle) - shinLength) < 1e-8);
    const foot = g.feet[limb.index];
    const { ankle, pitch, shoeScale } = limb;
    assert.deepEqual(limb.shoeOrigin, projectJoint(ankle));
    if (forwardZ) {
      const edge = limb.shoeOrigin.y + (shoe.sole + limb.sole + limb.vamp) * shoeScale;
      assert(Math.abs(g.y + unit * (edge + foot.lift) - foot.y) < 1e-8);
    }
    // Transform both ends of the rigid sole back to the floor. A heel
    // strike pins only the heel, toe-off only the toe, a flat shoe both.
    for (const end of [shoe.heel, shoe.toe]) {
      const down = (shoe.sole * Math.cos(pitch) + end * Math.sin(pitch)) * shoeScale;
      assert(ankle.h - down >= foot.lift - 1e-8);
      if (end * pitch < 0) continue;
      const along = (end * Math.cos(pitch) - shoe.sole * Math.sin(pitch) - end) * shoeScale;
      assert(Math.abs(g.x + unit * (ankle.x + forwardX * along) - foot.x) < 1e-8);
      assert(Math.abs(g.y + .5 * unit * (ankle.z + forwardZ * along) - foot.y) < 1e-8);
      assert(Math.abs(ankle.h - down - foot.lift) < 1e-8);
    }
  }
  return pose;
}

test("both rigid bones keep their length and the loaded shoe stays on its flagstone", () => {
  for (const [facing,dx,dy] of routes) {
    const w = walker(facing,dx,dy), floor = [null,null];
    let transfers = 0, last, high = 0, low = 180;
    for (let i = 0; i < 230; i++) {
      const step = i % 3 ? 1/90 : 1/45;
      advance(w, dx, dy, step);
      const pose = verifyRig(w);
      if (last !== w.row) { transfers++; last = w.row; }
      for (const limb of pose.legs) {
        const n = limb.index, foot = w.gait.feet[n];
        if (foot.lift > 0) floor[n] = null;
        else if (floor[n]) assert.deepEqual([foot.x, foot.y], floor[n]);
        else floor[n] = [foot.x, foot.y];
        const flex = flexion(limb);
        high = Math.max(high, flex); low = Math.min(low, flex);
      }
    }
    assert(transfers >= 2);
    assert(high > 52 && high < 83 && low < 20, [facing,low,high].join(" "));
  }
});

test("a stride follows the filmed contact, roll, toe release, passing and heel lead on each leg", () => {
  for (const [facing, dx, dy] of routes.slice(0, 4)) {
    const w = walker(facing, dx, dy), drawings = [];
    for (let i = 0; i < 480 && drawings.length < 23; i++) {
      advance(w, dx, dy, 1/120);
      const g = w.gait;
      if (g.starting) continue;
      const pose = verifyRig(w);
      const frame = { x: g.x, y: g.y, support: pose.legs[w.row], free: pose.legs[1-w.row],
        height: pose.pelvis.h, ...pose };
      if (drawings.at(-1)?.index === g.index) {
        assert.deepEqual(frame, drawings.at(-1).frame);
        drawings.at(-1).ticks++;
      } else {
        drawings.push({ index: g.index, frame, ticks: 1 });
      }
    }
    assert.equal(drawings.length, 23);
    const ahead = (a, b) => (a.x - b.x) * dx + (a.z - b.z) * dy;
    for (const start of [0,11]) {
      const step = drawings.slice(start, start + 12);
      const [contact, load, roll, down, release, fold, passing, swing, up, reach, lead, opposite] =
        step.map(d => d.frame);
      // The repeated frames of the 30 fps recording hold twice as long.
      assert(step[2].ticks > step[1].ticks * 1.5 && step[6].ticks > step[5].ticks * 1.5);
      assert(contact.support.pitch < load.support.pitch && load.support.pitch < roll.support.pitch);
      assert(roll.support.pitch < 0 && down.support.pitch === 0);
      assert(flexion(down.support) > flexion(contact.support));
      assert(down.height < contact.height && contact.height - down.height < 10);
      assert(passing.height > down.height && Math.abs(passing.weight) > Math.abs(down.weight));
      assert(ahead(down.free.knee, down.free.hip) < 0);
      assert(ahead(release.free.knee, release.free.hip) < 16);
      assert(ahead(passing.free.knee, passing.free.hip) > 20);
      assert(ahead(swing.free.knee, passing.free.knee) > 0);
      assert(flexion(passing.free) > 58 && flexion(passing.free) < 78);
      assert(fold.free.pitch > Math.PI / 3 && fold.free.pitch > passing.free.pitch);
      assert(passing.free.pitch > Math.PI / 4 && passing.free.pitch > swing.free.pitch);
      assert.equal(passing.support.pitch, 0);
      assert(up.height > down.height && reach.height > opposite.height);
      assert(up.support.pitch > 0 && up.free.pitch > 0);
      assert(flexion(lead.free) < 30);
      assert(lead.free.pitch < 0 && lead.support.pitch > 0);
      assert.equal(opposite.support.index, contact.free.index);
      assert(opposite.support.pitch < 0 && opposite.free.pitch > 0);
      assert(Math.abs(opposite.height - contact.height) < 2);
    }
  }
});

test("the heel rises over a planted toe, then the shoe swings low over the floor", () => {
  for (const [facing, dx, dy] of routes.slice(0, 4)) {
    for (const speed of [1, .45]) {
      const w = walker(facing, dx, dy), lifted = new Set();
      let lastHeel;
      for (let i = 0; i < 360 && lifted.size < 2; i++) {
        advance(w, dx * speed, dy * speed, dt);
        const g = w.gait;
        if (g.starting) continue;
        const leg = verifyRig(w).legs[1 - w.row];
        const foot = g.feet[leg.index];
        const heel = leg.ankle.h - (shoe.sole * Math.cos(leg.pitch) + shoe.heel * Math.sin(leg.pitch)) * leg.shoeScale;
        if (g.index <= 3) {
          assert.equal(foot.lift, 0);
          if (g.index) assert(heel >= lastHeel);
          lastHeel = heel;
        } else {
          assert(foot.lift > 0 && foot.lift <= 12);
          if (g.index === 5) {
            assert(heel > lastHeel + 10);
            lifted.add(leg.index);
          }
        }
      }
      assert.equal(lifted.size, 2);
    }
  }
});

test("release lowers the free shoe before the support shoe can step", () => {
  for (const [facing, dx, dy] of routes.slice(0,4)) {
    for (const phase of [.03, .27, .54, .77, .94]) {
      const w = walker(facing, dx, dy);
      do { advance(w, dx, dy, dt); } while (w.phase < phase && !w.resting);
      const stance = w.row, from = w.gait.feet[stance];
      for (let i = 0; i < 40 && !w.resting; i++) {
        advance(w, 0, 0, dt);
        verifyRig(w);
        if (w.row === stance) {
          assert.equal(w.gait.feet[stance].x, from.x);
          assert.equal(w.gait.feet[stance].y, from.y);
        }
        if (w.gait.feet[stance].lift > 0) assert.equal(w.gait.feet[1-stance].lift, 0);
      }
      assert(w.resting);
      const feet = structuredClone(w.gait.feet);
      assert(feet.every(f => f.lift === 0));
      assert.equal(advance(w, 0, 0, dt), false);
      assert.deepEqual(w.gait.feet, feet);
    }
  }
});

test("a reversal transfers weight through intermediate bearings before stepping away", () => {
  const w = createWalker();
  walk(w, -1, 0, .45);
  const x = w.x;
  advance(w, 1, 0, dt);
  assert(w.landing);
  assert.equal(w.turn, null);
  assert.equal(w.heading, -Math.PI / 2);
  while (w.landing) {
    advance(w, 1, 0, dt);
  }
  advance(w, 1, 0, dt);
  assert(w.turn);
  assert(w.heading > -Math.PI / 2 && w.heading < 0);
  const headings = new Set();
  for (let i = 0; i < 12; i++) {
    advance(w, 1, 0, dt);
    headings.add(w.heading);
    assert(w.x <= x && x - w.x < 11);
  }
  assert.equal(headings.size, 12);
  walk(w, 1, 0, .65);
  assert.equal(w.facing, "right");
  assert.equal(w.turn, null);
  assert(w.x > x + 25);
});

test("shorter steps slow the stride and diagonal travel stays within the walking speed", () => {
  const full = createWalker(), half = createWalker(), diagonal = createWalker();
  for (const w of [full, half, diagonal]) {
    w.facing = "right";
    w.heading = headings.right;
  }
  const start = full.x, floor = full.y;
  walk(full, 1, 0, .45);
  walk(half, .5, 0, .45);
  walk(diagonal, 1, 1, .45);
  const ratio = (half.x - start) / (full.x - start);
  assert(ratio > .46 && ratio < .54);
  assert(half.row + half.phase < full.row + full.phase);
  assert(Math.hypot(diagonal.x-start, 2*(diagonal.y-floor)) < (full.x-start)*1.03);
  verifyRig(diagonal);
});

test("the side aisle permits depth while the tank excludes its footprint", () => {
  const w = createWalker();
  w.x = 1175;
  const initial = perspective(w.y);
  walk(w, 0, -1, 5);
  const farY = w.y;
  assert(Math.abs(farY - backOfFloor(w.x)) < .01);
  assert(perspective(farY) < initial * .90);
  for (let i = 0; i < 260; i++) {
    advance(w, -1, 0, dt);
    assert(w.y >= backOfFloor(w.x) - .001);
  }
  assert(w.y > farY + 170);
  walk(w, 0, 1, 6);
  assert(w.y <= 941);
  assert(perspective(w.y) > initial);
});

test("all four edges stop the walker, including diagonal pressure and the final coast", () => {
  const w = createWalker();
  for (const [dx, dy, x, y] of [
    [-1, 0, 300, 888], [1, 0, 1465, 889], [-1, 1, 300, 910],
    [1, -1, 1465, 889], [0, 1, 1465, 910], [0, -1, 1465, 889]
  ]) {
    for (let i = 0; i < 1300; i++) {
      const moving = advance(w, dx, dy, dt);
      assert(w.x >= 300 && w.x <= 1465);
      assert(w.y >= backOfFloor(w.x) && w.y <= 910);
      assert(w.gait?.feet.every(foot => foot.y <= 930) ?? true);
      if (!moving) break;
    }
    assert(w.resting && !w.landing && !w.turn);
    assert.deepEqual([w.x, w.y], [x, y]);
    assert.equal(advance(w, dx, dy, dt), false);
  }
});

test("a short turn finishes in place when the key is released", () => {
  const w = createWalker();
  walk(w, 0, -1, .1);
  assert(w.turn);
  walk(w, 0, 0, .4);
  assert.deepEqual([w.x, w.y, w.facing], [1086, 847, "back"]);
  assert(w.resting && !w.turn);
});

test("the right rim of the terrarium keeps both shoes off the stone base", () => {
  const w = createWalker();
  walk(w, 0, -1, 3);
  assert.equal(w.y, backOfFloor(1086));
  assert(w.gait.feet.every(foot => foot.x > 1080 || foot.y > 810));
  assert(w.resting);
});

test("crossing a floor corner cannot add speed or leave a drawing inside the wall", () => {
  const w = createWalker();
  for (let i = 0; i < 1200; i++) {
    const { x, y } = w;
    if (!advance(w, -1, -1, dt)) break;
    const distance = Math.hypot(w.x - x, 2 * (w.y - y));
    assert(distance <= 146 * 1.065 * perspective(y) * dt + 1e-6);
    if (w.gait) assert(w.gait.y >= backOfFloor(w.gait.x));
  }
  assert.equal(w.x, 300);
});
