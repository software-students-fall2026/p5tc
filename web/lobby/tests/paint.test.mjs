import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, createWalker } from "../walk.js";
import { loadArtwork, paintStill, wizardPainter } from "../wizard.js";
import { shoe } from "../legs.js";

// Record the drawing operations without requiring a browser or a canvas library.
function surface(width, height) {
  const frames = [];
  let depth = 0;
  const finite = (...numbers) => assert(numbers.every(Number.isFinite));
  const gradient = () => ({ addColorStop() {} });
  const context = {
    translate: finite, rotate: finite, scale: finite, fillRect: finite,
    createLinearGradient: gradient, createRadialGradient: gradient,
    fill() {}, stroke() {}, clip() {},
    save() { depth++; },
    restore() { assert(--depth >= 0); },
    clearRect(...bounds) {
      assert.equal(depth, 0);
      assert.deepEqual(bounds, [0, 0, width, height]);
      frames.push([]);
    },
    drawImage(image, ...args) {
      finite(...args);
      frames.at(-1).push({ name: image.src.pathname.split("/").at(-1), args });
    }
  };
  const style = { setProperty(key, value) { this[key] = value; } };
  return {
    width, height, frames, style, parentElement: { style },
    getContext: () => context, depth: () => depth
  };
}

test("the same B shoes and painted fabric survive every step, turn and static pose", async t => {
  assert.deepEqual(shoe, { heel: -16, toe: 49, sole: 21 });
  globalThis.Path2D = class {
    constructor(path) { assert(!/NaN|Infinity/.test(path)); }
  };
  globalThis.Image = class { async decode() {} };
  t.after(() => {
    delete globalThis.Path2D;
    delete globalThis.Image;
  });

  const sheets = await loadArtwork(true);
  const canvas = surface(1152, 1440);
  const paint = wizardPainter(canvas, sheets);
  const w = createWalker();
  paint(w);
  assert.equal(canvas.style.left, 1086 / 1672 * 100 + "%");
  assert.equal(canvas.style.top, 847 / 941 * 100 + "%");
  assert.equal(canvas.style["--perspective"], 1);
  paint(w);
  assert.equal(canvas.frames.length, 1);

  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, -1], [0, 0]]) {
    for (let i = 0; i < 150; i++) {
      advance(w, dx, dy, 1 / 60);
      paint(w);
      const frame = w.gait ?? w;
      assert.equal(canvas.style.left, frame.x / 1672 * 100 + "%");
      assert.equal(canvas.style.top, frame.y / 941 * 100 + "%");
      if (w.gait) {
        const height = 1672 / 2.4;
        const top = (941 - height) * parseFloat(canvas.style["--focus"]) / 100;
        for (const foot of w.gait.feet) assert(foot.y + 9 <= top + height);
      }
    }
  }
  // The painter holds each drawing across refreshes instead of blending poses.
  assert(canvas.frames.length > 50 && canvas.frames.length < 200);
  const names = new Set(canvas.frames.flat().map(part => part.name));
  assert.deepEqual(names, new Set(["study", "pivot", "left", "right", "front", "back"]
    .map(name => name + ".webp")));

  const stills = surface(960, 1280);
  for (const pose of ["study", "left", "right", "front", "back"]) {
    stills.dataset = { pose };
    paintStill(stills, sheets);
    assert.equal(stills.frames.at(-1).at(-1).name, pose + ".webp");
  }
  for (const frame of [...canvas.frames, ...stills.frames]) {
    const cuffs = frame.filter(part => part.args[1] === 1285);
    assert.equal(cuffs.length, 2);
    for (const cuff of cuffs) assert.deepEqual(cuff.args.slice(-2), [42, 51]);
  }
  assert.equal(canvas.depth(), 0);
  assert.equal(stills.depth(), 0);
});

test("the lobby entry point paints the study and connects keyboard input", async t => {
  const canvas = surface(1152, 1440);
  const view = new EventTarget();
  view.document = {
    querySelector: selector => selector === "canvas.wizard" ? canvas : null,
    querySelectorAll: () => [],
    addEventListener() {}
  };
  view.performance = { now: () => 0 };
  let tick;
  view.requestAnimationFrame = callback => { tick = callback; return 1; };
  globalThis.window = view;
  globalThis.document = view.document;
  globalThis.Path2D = class {};
  globalThis.Image = class { async decode() {} };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.Path2D;
    delete globalThis.Image;
  });

  await import("../lobby.js");
  assert.equal(canvas.frames[0].at(-1).name, "study.webp");
  view.dispatchEvent(Object.assign(new Event("keydown"), { key: "a" }));
  for (let time = 16; time < 350; time += 16) tick(time);
  assert(parseFloat(canvas.style.left) < 1086 / 1672 * 100);
  assert.equal(canvas.frames.at(-1).at(-1).name, "left.webp");
});
