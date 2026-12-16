import { footfalls, lobbySound } from "./sound.js";
import { playArchive } from "./archive.js";
import { createDraft, HEIGHT, Navigation, nearby, owns, WIDTH } from "./model.js";
import { renderPage } from "./views.js";
import { playCompose } from "./compose.js";

const stage = document.querySelector("#stage");
const lobby = document.querySelector("#lobby");
const surface = document.querySelector("#scene");
const playerNode = document.querySelector("#player");
const status = document.querySelector("#status");
const logout = document.querySelector("#logout");
const prompts = [...lobby.querySelectorAll("[data-station]")];
const sound = lobbySound(window, document, document.querySelector("#mute"));
const steps = footfalls(sound.play);
const nav = new Navigation();
const state = { items: [], actor: "", draft: null, nav };
let csrf = "";
let pending;
let entering = false;
let animation;
let saving = false;
let generation = 0;

function tell(message = "") {
    status.textContent = message;
    status.hidden = !message;
}

function apply(data) {
    state.items = data.items;
    state.actor = data.actor;
    csrf = data.csrf;
    logout.hidden = false;
}

async function request(path, options) {
    const result = await fetch(path, { cache: "no-store", ...options });
    if (result.status === 401) {
        location.assign("/auth/login");
        throw Error("Your session has ended.");
    }
    const data = await result.json().catch(() => null);
    if (!result.ok || !data) {
        throw Error(data?.error ?? "Unable to reach the archive. Please try again.");
    }
    return data;
}

function load() {
    if (!pending) {
        pending = request("/api/archive").then(apply).finally(() => { pending = null; });
    }
    return pending;
}

function rememberScroll() {
    const scroller = surface.querySelector("[data-scroll]");
    if (scroller) nav.page.scroll = scroller.scrollTop;
}

function draw(focus = true) {
    const active = nav.page.name !== "lobby";
    lobby.hidden = active;
    surface.hidden = !active;
    sound.setActive(!active);
    walk.setActive(!active);
    if (active) {
        surface.replaceChildren(renderPage(state, act));
        const scroller = surface.querySelector("[data-scroll]");
        if (scroller) scroller.scrollTop = nav.page.scroll;
        if (focus) surface.querySelector("h1")?.focus({ preventScroll: true });
    } else {
        surface.replaceChildren();
        if (focus) lobby.focus({ preventScroll: true });
    }
}

function open(name, key) {
    rememberScroll();
    nav.push(name, key);
    draw();
}

function beginEdit(key) {
    const item = state.items.find(row => row.id === key);
    if (key && !owns(item, state.actor)) return;
    const values = createDraft(item);
    state.draft = { key, revision: item?.revision, values, original: JSON.stringify(values) };
    open("compose", key);
}

async function interact(requestedStation) {
    const station = nearby(walk.player);
    if (!station || entering || nav.page.name !== "lobby") return;
    if (requestedStation && requestedStation !== station) return;
    entering = true;
    walk.setActive(false);
    const intent = ++generation;
    tell(station === "archive" ? "Opening the archive…" : "");
    try {
        await load();
        if (intent !== generation) return;
        tell();
        if (station === "archive") {
            animation = new AbortController();
            for (const prompt of prompts) prompt.hidden = true;
            await playArchive(document.querySelector("#composeFilm"), walk.player, animation.signal, sound.play);
            if (intent !== generation) return;
        }
        if (station === "archive") open("archive");
        else {
            animation = new AbortController();
            for (const prompt of prompts) prompt.hidden = true;
            const played = await playCompose(stage, document.querySelector("#composeFilm"),
                walk.player, animation.signal, sound.play);
            if (intent !== generation) return;
            beginEdit();
            if (played) stage.animate([{ opacity: 0 }, { opacity: 1 }], 260);
        }
    } catch (error) {
        if (generation === intent) tell(error.message);
    } finally {
        if (intent === generation) {
            animation = null;
            entering = false;
            if (nav.page.name === "lobby") walk.setActive(true);
        }
    }
}

function back() {
    if (nav.page.name === "lobby") {
        animation?.abort();
        sound.stopEffects();
        animation = null;
        generation++;
        entering = false;
    }
    if (nav.page.name === "compose") {
        const { original, values } = state.draft;
        if (original !== JSON.stringify(values) && !confirm("Discard unsaved changes?")) return;
        state.draft = null;
    }
    tell();
    nav.back();
    draw();
}

async function save(event) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const submit = form.querySelector("[type=submit]");
    const draft = state.draft;
    const edit = Boolean(draft.key);
    submit.disabled = true;
    saving = true;
    tell("Saving…");
    try {
        const data = await request(edit ? "/api/creatures/" + encodeURIComponent(draft.key)
            : "/api/creatures", {
            method: edit ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json", "X-CSRF-Token": csrf,
                ...(edit ? { "X-Revision": String(draft.revision) } : {}),
            },
            body: JSON.stringify(draft.values),
        });
        apply(data);
        state.draft = null;
        nav.back();
        if (!edit) nav.push("overview", data.key);
        draw();
        tell();
    } catch (error) {
        tell(error.message);
    } finally {
        submit.disabled = false;
        saving = false;
    }
}

function act(action, first, second) {
    if (saving) return;
    tell();
    if (action === "back") back();
    else if (action === "archive") { nav.archive(); draw(); }
    else if (["overview", "reading", "relations", "picker", "note"].includes(action)) {
        open(action, first);
    } else if (action === "edit") beginEdit(first);
    else if (action === "save") save(first);
    else if (action === "portrait") {
        state.draft.values.portrait = first;
        for (const choice of surface.querySelectorAll("[data-portrait]")) {
            choice.setAttribute("aria-pressed", String(choice.dataset.portrait === first));
        }
    } else if (action === "connect") {
        state.draft.values.links.push({ target: first, description: "" });
        back();
    } else if (action === "remove") {
        if (confirm("Remove this connection and its description?")) {
            rememberScroll();
            state.draft.values.links = state.draft.values.links.filter(link => link.target !== first);
            draw();
        }
    } else if (action === "confirmNote") {
        state.draft.values.links.find(link => link.target === first).description = second.trim();
        back();
    } else if (action === "page") {
        nav.page.index = first;
        draw();
    }
}

logout.addEventListener("click", async () => {
    logout.disabled = true;
    try {
        await request("/auth/logout", { method: "POST", headers: { "X-CSRF-Token": csrf } });
        location.assign("/auth/login");
    } catch (error) {
        tell(error.message);
        logout.disabled = false;
    }
});

for (const prompt of prompts) {
    prompt.addEventListener("click", () => {
        if (!prompt.hidden) interact(prompt.dataset.station);
    });
}

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.repeat && !saving) {
        if (nav.page.name !== "lobby" || entering) {
            event.preventDefault();
            back();
        }
        return;
    }
    if (nav.page.name !== "lobby" || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key.toLowerCase() === "e" && !event.repeat) interact();
});

function fit() {
    const scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
    stage.style.setProperty("--scale", scale);
}
window.addEventListener("resize", fit);
fit();

const walk = window.createHallWalk({
    stage: lobby,
    actor: playerNode,
    art: "/art/character/",
    onError: tell,
    onMove(player) {
        steps(player);
        const station = nearby(player);
        for (const prompt of prompts) prompt.hidden = prompt.dataset.station !== station;
    },
});
load().catch(error => tell(error.message));
