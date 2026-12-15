// Docker copies this classic script into /game/. The art review also runs directly from Assets/.
"use strict";

window.createHallWalk = function createHallWalk({
  stage, hall = stage, actor, art, onMove = () => {}, onReady = () => {}, onError
}) {
  const view = window, doc = view.document;
  const pad = doc.getElementById("stick"), knob = doc.getElementById("knob");
  const context = doc.getElementById("sprite").getContext("2d");
  const clips = {
    right: { file: "naturalist_walk_right_sprite_v003.png", count: 10, stride: 184 },
    left: { file: "naturalist_walk_left_sprite_v002.png", count: 10, stride: 166 },
    front: { file: "naturalist_walk_front_sprite_v003.png", count: 8, stride: 174 },
    back: { file: "naturalist_walk_back_sprite_v002.png", count: 8, stride: 174 },
    turn: { file: "naturalist_turn_sprite_v001.png", count: 8, stride: 174 }
  };
  const turnFeet = [
    [230,484], [198,486], [184,485], [180,482], [214,483], [188,483], [191,484], [176,484]
  ];
  const headings = ["front", "right", "back", "left"];
  const speed = 158; // Hall pixels per second at full tilt, before depth projection.
  const depth = .28;
  const origin = { x: 960, y: 869 };
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

  function newWalker() {
    return { ...origin, heading: 0, target: 0, turnTime: 0, walking: false, phase: 0, settling: 0 };
  }

  function settle(w, dt) {
    if (!w.walking) return;
    // A brief feet-together drawing bridges a wide stride and the standing pose.
    if (!w.settling) {
      const side = w.heading % 4 !== 0;
      w.phase = (w.phase < .5 ? 0 : .5) + (side ? .2 : .375);
      w.settling = .075;
    }
    w.settling = Math.max(0, w.settling - dt);
    w.walking = w.settling > 0;
  }

  function advance(w, x, y, dt) {
    const strength = Math.hypot(x, y);
    if (!strength) return settle(w, dt);
    const budget = dt * speed / Math.max(1, strength);
    const nextX = clamp(w.x + x * budget, 148, 1772);
    // The bookcase and desk come forward from the window. Leave room for the boots.
    const shelf = clamp((712 - nextX) / 120, 0, 1);
    const desk = clamp((nextX - 1220) / 145, 0, 1);
    const nextY = clamp(w.y + y * budget * depth, 840 + 24 * shelf + 38 * desk, 932);
    const dx = nextX - w.x, dy = (nextY - w.y) / depth;
    const travel = Math.hypot(dx, dy);
    if (travel < .0001) return settle(w, dt);

    // Follow the actual path along a wall. Small variations around a diagonal
    // should not repeatedly turn B between the profile and the front view.
    const side = Math.abs(dx) >= Math.abs(dy) * (w.target % 4 ? .83 : 1.18);
    w.target = side ? (dx > 0 ? 2 : 6) : (dy > 0 ? 0 : 4);
    if (w.heading !== w.target) {
      if (w.walking) return settle(w, dt);
      w.turnTime += dt;
      if (w.turnTime >= .065) {
        w.turnTime -= .065;
        const arc = (w.target - w.heading + 8) % 8;
        w.heading = (w.heading + (arc <= 4 ? 1 : 7)) % 8;
      }
      return;
    }

    w.turnTime = 0;
    w.settling = 0;
    const clip = clips[headings[w.heading / 2]];
    // Launch from a passing pose. One full cycle covers two footfalls.
    if (!w.walking) w.phase = clip.count === 10 ? .2 : .375;
    w.phase = (w.phase + travel / clip.stride) % 1;
    w.walking = true;
    w.x = nextX;
    w.y = nextY;
  }

  const keys = new Set();
  const sheets = {};
  let walker = newWalker(), pointer = null, stick = null;
  let active = true, previous, request = null, lastPose, ready = false;

  function fadeJoystick(centerX, feetY) {
    const radius = pad.offsetWidth / 2;
    if (!radius) return;
    // Measure from the pad center to B's painted bounds, excluding the transparent side gutters.
    const dx = Math.max(0, Math.abs(pad.offsetLeft + radius - centerX) - actor.clientWidth / 3);
    const cy = pad.offsetTop + radius;
    const dy = Math.max(0, cy - feetY, feetY - actor.clientHeight - cy);
    const gap = Math.hypot(dx, dy) - radius;
    const distance = clamp(gap / (radius * .35), 0, 1);
    pad.style.opacity = distance === 1 ? "" : String(.3 + .7 * distance);
  }

  function position({ x, y }) {
    const hallX = hall.clientWidth * x / 1920;
    const pan = clamp(hallX - stage.clientWidth / 2, 0, hall.clientWidth - stage.clientWidth);
    if (active) fadeJoystick(hallX - pan, hall.clientHeight * y / 1080);
    if (hall !== stage) hall.style.left = -pan + "px";
    actor.style.left = (100 * x / 1920) + "%";
    actor.style.top = (100 * y / 1080) + "%";
  }

  function paint(name, cell) {
    const count = clips[name].count;
    const pose = name + cell;
    if (pose === lastPose) return;
    lastPose = pose;
    const [px, py] = name === "turn" ? turnFeet[cell] : [192, 494];
    const column = cell % (count / 2), row = Math.floor(cell / (count / 2));
    context.clearRect(0, 0, 384, 512);
    context.drawImage(sheets[name], column * 384, row * 512, 384, 512, 192 - px, 494 - py, 384, 512);
  }

  function draw() {
    if (!ready || !active) return;
    position(walker);
    const name = walker.walking ? headings[walker.heading / 2] : "turn";
    paint(name, walker.walking ? Math.floor(walker.phase * clips[name].count) : walker.heading);
    onMove(walker);
  }

  function tick(time) {
    request = null;
    const dt = clamp((time - previous) / 1000, 0, .05);
    previous = time;
    const x = (keys.has("d") || keys.has("arrowright")) - (keys.has("a") || keys.has("arrowleft"));
    const y = (keys.has("s") || keys.has("arrowdown")) - (keys.has("w") || keys.has("arrowup"));
    advance(walker, stick?.x ?? x, stick?.y ?? y, dt);
    draw();
    if (keys.size || stick || walker.settling) request = view.requestAnimationFrame(tick);
  }

  function wake() {
    if (request !== null || !ready || !active) return;
    previous = view.performance.now();
    request = view.requestAnimationFrame(tick);
  }

  function release(event) {
    if (pointer === null || (event && event.pointerId !== pointer)) return;
    const id = pointer;
    pointer = stick = null;
    if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
    knob.style.transform = "";
    wake();
  }

  function steer(event) {
    if (event.pointerId !== pointer) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) return release(event);
    const { left, top, width } = pad.getBoundingClientRect();
    // Pointer events are in screen pixels. The knob travels in unscaled hall pixels.
    const scale = pad.offsetWidth / width;
    const x = (event.clientX - left - width / 2) * scale;
    const y = (event.clientY - top - width / 2) * scale;
    const distance = Math.hypot(x, y) || 1;
    const limit = (pad.offsetWidth - knob.offsetWidth) / 2;
    const travel = Math.min(distance, limit) / distance;
    const strength = clamp((distance / limit - .2) / .8, 0, 1) / distance;
    knob.style.transform = `translate(${x * travel}px, ${y * travel}px)`;
    stick = { x: x * strength, y: y * strength };
    wake();
  }

  function stop() {
    keys.clear();
    release();
    if (request !== null) view.cancelAnimationFrame(request);
    request = null;
    walker.walking = false;
    walker.settling = 0;
    walker.turnTime = 0;
    draw();
  }

  pad.addEventListener("pointerdown", event => {
    if (!active || doc.hidden || pointer !== null || event.button !== 0) return;
    pad.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    steer(event);
  });
  pad.addEventListener("pointermove", steer);
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(name, release);
  view.addEventListener("keydown", event => {
    if (!active || doc.hidden || event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (/^([wasd]|arrow(left|up|right|down))$/.test(key)) {
      event.preventDefault();
      if (!event.repeat) {
        keys.add(key);
        wake();
      }
    }
  });
  view.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
  view.addEventListener("blur", stop);
  view.addEventListener("pagehide", stop);
  view.addEventListener("resize", () => { release(); draw(); });
  doc.addEventListener("visibilitychange", () => { if (doc.hidden) stop(); });

  const maxAttempts = 3;
  const failed = [];
  let remaining = Object.keys(clips).length;

  function loadSheet(name, clip, attempt = 1) {
    const sheet = new view.Image();
    let settled = false;
    function finish(valid) {
      if (settled) return;
      settled = true;
      if (valid) sheets[name] = sheet;
      else if (attempt < maxAttempts) return loadSheet(name, clip, attempt + 1);
      else failed.push(clip.file);

      if (--remaining) return;
      if (failed.length) {
        onError(`Could not load character sprites after ${maxAttempts} attempts: ${failed.join(", ")}. Reload the page to try again.`);
        return;
      }
      ready = true;
      onReady();
      draw();
      if (keys.size || stick) wake();
    }
    sheet.onerror = () => finish(false);
    sheet.onload = () => finish(sheet.naturalWidth === clip.count / 2 * 384 && sheet.naturalHeight === 1024);
    sheet.src = art + clip.file;
  }

  for (const [name, clip] of Object.entries(clips)) loadSheet(name, clip);

  return {
    clips, speed,
    get player() { return walker; },
    get direction() { return headings[walker.target / 2]; },
    setActive(enabled) {
      active = enabled;
      stop();
    },
    recenter() {
      walker = newWalker();
      stop();
    },
    showFrame(name, cell) {
      if (!ready || active) return;
      position(origin);
      paint(name, cell);
    },
  };
};
