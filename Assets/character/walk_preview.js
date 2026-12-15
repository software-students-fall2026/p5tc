"use strict";

function startPreview(view) {
  const doc = view.document;
  const byId = id => doc.getElementById(id);
  const stage = byId("stage"), pad = byId("stick");
  const choices = doc.querySelectorAll("[data-clip]");
  let inspect = false, playing = false, slow = false, selection = "right", frame = 0;
  let previous, request = null;
  const walk = view.createHallWalk({
    stage, hall: byId("hall"), actor: byId("actor"), art: "final/",
    onReady() { byId("status").hidden = true; if (inspect) draw(); },
    onError(message) { byId("status").textContent = message; },
  });
  const { clips, speed } = walk;

  function draw() {
    const cell = Math.floor(frame);
    byId("counter").textContent = (cell + 1) + " / " + clips[selection].count;
    walk.showFrame(selection, cell);
  }

  function tick(time) {
    const dt = Math.max(0, Math.min((time - previous) / 1000, .05));
    previous = time;
    const { count, stride } = clips[selection];
    frame = (frame + dt * count * speed / stride * (slow ? .5 : 1)) % count;
    draw();
    request = view.requestAnimationFrame(tick);
  }

  function play(active) {
    playing = active;
    byId("play").textContent = active ? "Pause" : "Play";
    if (request !== null) view.cancelAnimationFrame(request);
    request = null;
    if (active) {
      previous = view.performance.now();
      request = view.requestAnimationFrame(tick);
    }
  }

  function select(name) {
    selection = name;
    frame = 0;
    for (const button of choices) button.setAttribute("aria-pressed", button.dataset.clip === name);
    byId("sheet").href = "final/" + clips[name].file;
    draw();
  }

  function mode(review) {
    play(false);
    inspect = review;
    stage.classList.toggle("inspecting", review);
    byId("guide").hidden = pad.hidden = review;
    byId("review").hidden = byId("sheet").hidden = !review;
    byId("inspect").setAttribute("aria-pressed", review);
    byId("roam").setAttribute("aria-pressed", !review);
    walk.setActive(!review);
    if (review) {
      select(walk.direction);
      play(!view.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
  }

  function step(delta) {
    play(false);
    const count = clips[selection].count;
    frame = (Math.floor(frame) + delta + count) % count;
    draw();
  }

  byId("roam").onclick = () => mode(false);
  byId("inspect").onclick = () => mode(true);
  byId("reset").onclick = walk.recenter;
  for (const button of choices) button.onclick = () => select(button.dataset.clip);
  byId("prev").onclick = () => step(-1);
  byId("next").onclick = () => step(1);
  byId("play").onclick = () => play(!playing);
  byId("slow").onclick = () => byId("slow").setAttribute("aria-pressed", slow = !slow);
  view.addEventListener("keydown", event => {
    if (!inspect || doc.hidden || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key !== "arrowleft" && key !== "arrowright") return;
    event.preventDefault();
    step(key === "arrowleft" ? -1 : 1);
  });
  view.addEventListener("blur", () => play(false));
  view.addEventListener("pagehide", () => play(false));
  view.addEventListener("resize", () => { if (inspect) draw(); });
  doc.addEventListener("visibilitychange", () => { if (doc.hidden) play(false); });
}

startPreview(window);
