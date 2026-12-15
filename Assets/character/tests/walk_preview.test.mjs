import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";

const file = name => fileURLToPath(new URL("../" + name, import.meta.url));
const html = readFileSync(file("walk_preview.html"), "utf8");
const script = file("walk_preview.js");
const code = readFileSync(script, "utf8");
const engine = file("walking.js");
const walking = readFileSync(engine, "utf8");

class Element extends EventTarget {
  style = {};
  clientWidth = 960;
  classList = { toggle() {} };
  setAttribute(name, value) { this[name] = value; }
}

// Drive the page using its real button IDs, PNG dimensions and a 60 Hz clock.
function preview(reduced = false, pendingSheets) {
  const nodes = Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(([, id]) => [id, new Element()]));
  const choices = [...html.matchAll(/data-clip="(\w+)"/g)].map(([, clip]) =>
    Object.assign(new Element(), { dataset: { clip } }));
  const draws = [];
  nodes.sprite.getContext = () => ({
    clearRect() {},
    drawImage(sheet, sx, sy, sw, sh, dx, dy, dw, dh) {
      assert.deepEqual([sw, sh, dw, dh], [384, 512, 384, 512]);
      assert(sx >= 0 && sy >= 0 && sx + sw <= sheet.naturalWidth && sy + sh <= sheet.naturalHeight);
      draws.push([sheet.name, sy / sh * (sheet.naturalWidth / sw) + sx / sw]);
    }
  });
  class Image {
    set src(path) {
      this.name = path.match(/naturalist_(?:walk_)?(\w+)_sprite/)[1];
      const data = readFileSync(file(path));
      this.naturalWidth = data.readUInt32BE(16);
      this.naturalHeight = data.readUInt32BE(20);
      if (pendingSheets) pendingSheets[this.name].push(this);
      else this.onload();
    }
  }
  const pad = nodes.stick;
  nodes.hall.clientHeight = 540;
  Object.assign(nodes.actor, { clientWidth: 118, clientHeight: 157 });
  Object.assign(pad, { offsetLeft: 740, offsetTop: 320, offsetWidth: 200 });
  pad.getBoundingClientRect = () => ({ left: pad.offsetLeft, top: pad.offsetTop, width: pad.offsetWidth });
  nodes.knob.offsetWidth = 80;
  pad.setPointerCapture = id => { pad.capture = id; };
  pad.releasePointerCapture = () => { pad.capture = null; };
  pad.hasPointerCapture = id => pad.capture === id;
  const doc = Object.assign(new EventTarget(), {
    getElementById: id => nodes[id], querySelectorAll: () => choices
  });
  let time = 0, pending;
  const view = Object.assign(new EventTarget(), {
    document: doc, Image, performance: { now: () => time }, matchMedia: () => ({ matches: reduced }),
    requestAnimationFrame(fn) { assert(!pending); pending = fn; return 1; },
    cancelAnimationFrame() { pending = null; }
  });
  runInNewContext(walking, { window: view }, { filename: engine });
  runInNewContext(code, { window: view }, { filename: script });
  if (!pendingSheets) assert(nodes.status.hidden);
  return {
    nodes, draws, view, choices,
    x: () => parseFloat(nodes.actor.style.left) * 19.2,
    y: () => parseFloat(nodes.actor.style.top) * 10.8,
    key(key, type = "keydown") { view.dispatchEvent(Object.assign(new Event(type), { key })); },
    pointer(type, x, y, pointerType = "touch", pointerId = 1) {
      pad.dispatchEvent(Object.assign(new Event(type), { pointerType, pointerId,
        buttons: 1, button: 0, clientX: x + pad.offsetLeft + pad.offsetWidth / 2,
        clientY: y + pad.offsetTop + pad.offsetWidth / 2 }));
    },
    run(n) {
      for (let i = 0; i < n; i++) {
        time += 1000 / 60;
        const fn = pending;
        pending = null;
        fn?.(time);
      }
    }
  };
}

test("keyboard and pointer turns use the short arc and both steps of a full cycle", () => {
  const keys = preview();
  keys.key("ArrowRight");
  keys.run(100);
  assert.deepEqual(keys.draws.slice(0, 3), [["turn", 0], ["turn", 1], ["turn", 2]]);
  assert.deepEqual(keys.draws.slice(3, 14).map(([, i]) => i), [2,3,4,5,6,7,8,9,0,1,2]);
  for (const device of ["mouse", "touch"]) {
    const drag = preview();
    drag.pointer("pointerdown", 90, 0, device);
    drag.run(100);
    assert.deepEqual(drag.draws, keys.draws);
    assert.equal(drag.x(), keys.x());
    drag.pointer("pointerup", 90, 0, device);
    drag.run(30);
    assert.equal(drag.x(), keys.x());
    assert.equal(drag.nodes.stick.capture, null);
  }
  keys.key("ArrowRight", "keyup");
  keys.key("A");
  const turnaround = keys.x();
  keys.run(4);
  assert.equal(keys.x(), turnaround);
  assert.equal(keys.draws.at(-1)[0], "right");
  assert([2, 7].includes(keys.draws.at(-1)[1]));
  keys.run(1);
  assert.deepEqual(keys.draws.at(-1), ["turn", 2]);
  keys.run(100);
  assert.equal(keys.draws.at(-1)[0], "left");
  // The return starts with a half turn, eight ticks longer than the quarter turn.
  assert(Math.abs(keys.x() - 960 - 158 * 8 / 60) < .01);
});

test("the entire joystick fades progressively and restores during one continuous drag", () => {
  for (const device of ["touch", "mouse"]) {
    const p = preview();
    const pad = p.nodes.stick;
    const opacity = () => Number(pad.style.opacity || 1);
    assert.equal(opacity(), 1);
    p.pointer("pointerdown", 90, 0, device);
    for (const direction of [1, -1]) {
      p.pointer("pointermove", 90 * direction, 0, device);
      let previous = opacity();
      for (let i = 0; i < 250; i++) {
        p.run(1);
        const change = (previous - opacity()) * direction;
        assert(change >= 0 && change < .05);
        previous = opacity();
      }
      assert.equal(opacity(), direction === 1 ? .3 : 1);
      assert.equal(pad.capture, 1);
    }
    assert.equal(pad.style.opacity, "");
    p.pointer("pointerup", -90, 0, device);
  }
});

test("the fade follows B on screen after camera panning, resizing and recentering", () => {
  const p = preview();
  const { stage, stick, reset } = p.nodes;
  p.key("d");
  p.run(180);
  assert.equal(stick.style.opacity, "0.3");
  stage.clientWidth = 432;
  Object.assign(stick, { offsetLeft: 281, offsetTop: 391, offsetWidth: 138 });
  p.view.dispatchEvent(new Event("resize"));
  assert.equal(stick.style.opacity, "");
  p.run(150);
  p.key("d", "keyup");
  p.run(30);
  assert.equal(stick.style.opacity, "0.3");
  reset.onclick();
  assert.equal(stick.style.opacity, "");
});

test("a centered stick is neutral, small drags slow the gait, and losing focus stops all input", () => {
  const p = preview();
  p.pointer("pointerdown", 0, 8);
  p.run(30);
  assert.equal(p.y(), 869);
  p.pointer("pointermove", 0, 36);
  p.pointer("pointerdown", 80, 0, "touch", 2);
  p.run(60);
  assert(Math.abs(p.y() - 869 - 158 * .28 / 2) < .01);
  assert.equal(p.x(), 960);
  p.key("w");
  p.pointer("pointercancel", 0, 36);
  p.run(60);
  assert.equal(p.draws.at(-1)[0], "back");
  p.pointer("pointerdown", 0, 90);
  p.view.dispatchEvent(new Event("blur"));
  const y = p.y();
  p.run(120);
  assert.equal(p.y(), y);
  assert.equal(p.nodes.knob.style.transform, "");
  assert.equal(p.nodes.stick.capture, null);
});

test("diagonals respect the floor, stop at edges and recenter in a narrow viewport", () => {
  const p = preview();
  p.nodes.stage.clientWidth = 400;
  p.view.dispatchEvent(new Event("resize"));
  assert.equal(p.nodes.hall.style.left, "-280px");
  p.key("d");
  p.key("w");
  p.run(150);
  assert.equal(p.draws.at(-1)[0], "right");
  p.run(550);
  assert.equal(p.x(), 1772);
  assert.equal(p.y(), 878);
  assert.equal(p.draws.at(-1)[0], "turn");
  p.nodes.reset.onclick();
  p.run(60);
  assert.equal(p.x(), 960);
  assert.equal(p.y(), 869);
  p.key("ArrowDown");
  p.run(150);
  assert.equal(p.y(), 932);
});

test("every inspection loop wraps, pauses, steps in both directions and preserves the hall position", () => {
  const p = preview();
  const n = p.nodes;
  p.key("a");
  p.run(60);
  const x = p.x();
  n.inspect.onclick();
  assert(n.stick.hidden);
  n.play.onclick();
  assert.equal(p.choices.length, 5);
  for (const button of p.choices) {
    button.onclick();
    const name = button.dataset.clip;
    const count = ["right", "left"].includes(name) ? 10 : 8;
    assert.deepEqual(p.draws.at(-1), [name, 0]);
    n.prev.onclick();
    assert.deepEqual(p.draws.at(-1), [name, count - 1]);
    p.key("ArrowRight");
    assert.deepEqual(p.draws.at(-1), [name, 0]);
    for (let i = 1; i <= count; i++) {
      n.next.onclick();
      assert.deepEqual(p.draws.at(-1), [name, i % count]);
    }
    n.play.onclick();
    const start = p.draws.length;
    p.run(80);
    assert.deepEqual(p.draws[start + count - 1], [name, 0]);
    n.play.onclick();
  }
  n.roam.onclick();
  p.run(45);
  assert.equal(p.x(), x);
  assert(!n.stick.hidden);
});

test("reduced motion starts paused and the half-speed control halves playback", () => {
  const p = preview(true);
  p.nodes.inspect.onclick();
  p.run(60);
  assert.equal(p.nodes.counter.textContent, "1 / 8");
  p.nodes.slow.onclick();
  p.nodes.play.onclick();
  p.run(60);
  assert.equal(p.nodes.counter.textContent, "4 / 8");
  p.view.document.hidden = true;
  p.view.document.dispatchEvent(new Event("visibilitychange"));
  p.run(60);
  assert.equal(p.nodes.counter.textContent, "4 / 8");
});

function loadingPreview() {
  const sheets = { right: [], left: [], front: [], back: [], turn: [] };
  const page = preview(false, sheets);
  const attempts = () => Object.values(sheets).map(images => images.length);
  assert.deepEqual(attempts(), [1, 1, 1, 1, 1]);
  return { ...page, sheets, attempts, status: page.nodes.status };
}

test("a sprite can recover on its last attempt without reloading other sheets", () => {
  const { sheets, attempts, status, draws } = loadingPreview();
  for (const name of ["right", "left", "front", "back"]) sheets[name][0].onload();
  sheets.turn[0].onerror();
  sheets.turn[0].onload(); // Late success from the failed request.
  sheets.turn[1].naturalHeight = 1;
  sheets.turn[1].onload();
  assert.equal(draws.length, 0);
  assert.equal(status.textContent, undefined);
  sheets.turn[2].onload();
  assert.deepEqual(attempts(), [1, 1, 1, 1, 3]);
  assert.equal(status.hidden, true);
  assert.deepEqual(draws, [["turn", 0]]);
});

test("a permanently invalid sheet reports its filename and stops after three attempts", () => {
  const { sheets, attempts, status, draws } = loadingPreview();
  for (const name of ["right", "left", "front", "turn"]) sheets[name][0].onload();
  for (let i = 0; i < 3; i++) {
    sheets.back[i].naturalWidth = 1;
    sheets.back[i].onload();
  }
  assert.deepEqual(attempts(), [1, 1, 1, 3, 1]);
  assert.match(status.textContent, /3 attempts.*naturalist_walk_back_sprite_v002\.png.*Reload/);
  assert(!status.hidden);
  assert.equal(draws.length, 0);
});

test("concurrent failures retry independently and report only exhausted sprites together", () => {
  const { sheets, attempts, status, draws, key, run } = loadingPreview();
  const { left, right, front, back, turn } = sheets;
  left[0].onerror();
  right[0].onerror();
  turn[0].onerror();
  front[0].onload();
  back[0].onload();
  right[1].onload();
  left[1].onerror();
  turn[1].onerror();
  left[2].onerror();
  assert.equal(status.textContent, undefined);
  turn[2].onerror();
  assert.deepEqual(attempts(), [2, 3, 1, 1, 3]);
  assert.match(status.textContent, /naturalist_walk_left_sprite_v002\.png/);
  assert.match(status.textContent, /naturalist_turn_sprite_v001\.png/);
  assert.doesNotMatch(status.textContent, /right/);
  assert(!status.hidden);
  key("a");
  run(60);
  assert.equal(draws.length, 0);
});
