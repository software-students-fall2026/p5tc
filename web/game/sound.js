const preference = "field-archives.lobbyMuted";
const clips = ["step0", "step1", "step2", "step3", "page0", "page1", "quill", "room"];

// Follow the two contacts in each sprite cycle. Ignore the passing pose
// used when stopping, turning or pressing against a wall.
export function footfalls(play) {
    let previous;
    return ({ walking, settling, phase }) => {
        const foot = walking && !settling ? Math.floor(phase * 2) : undefined;
        if (foot !== undefined && previous !== undefined && foot !== previous) play("step");
        previous = foot;
    };
}

export function lobbySound(view, doc, button) {
    let context, room, muted = false, active = true, step = 0;
    const buffers = new Map();
    const effects = new Set();
    try { muted = view.localStorage.getItem(preference) === "true"; } catch { /* Private browsing */ }

    function audible() {
        return active && !muted && !doc.hidden;
    }

    function stopEffects() {
        for (const source of effects) source.stop();
        effects.clear();
    }

    function play(name) {
        if (!audible() || context?.state !== "running") return;
        if (name === "step") {
            step = (step + 1 + Math.floor(Math.random() * 3)) % 4;
            name = "step" + step;
        }
        if (!buffers.has(name)) return;
        const source = context.createBufferSource();
        source.buffer = buffers.get(name);
        if (name === "room") {
            source.loop = true;
            room = source;
            const fade = context.createGain();
            fade.gain.value = 0;
            fade.gain.setTargetAtTime(1, context.currentTime, .35);
            source.connect(fade);
            fade.connect(context.destination);
        } else {
            source.connect(context.destination);
            effects.add(source);
            source.onended = () => effects.delete(source);
        }
        source.start();
    }

    function sync() {
        if (!audible()) {
            stopEffects();
            room?.stop();
            room = null;
        } else if (!room) play("room");
    }

    async function load(name) {
        try {
            const response = await view.fetch("./audio/" + name + ".wav");
            if (!response.ok) return;
            buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()));
            if (name === "room") sync();
        } catch { /* A missing clip should never delay an animation. */ }
    }

    async function unlock(event) {
        if (!audible() || event?.target === button || !view.AudioContext) return;
        try {
            if (!context) {
                context = new view.AudioContext();
                context.onstatechange = sync;
                clips.forEach(load);
            }
            if (context.state !== "running") await context.resume();
            sync();
        } catch { /* Retry on the next gesture if playback is blocked. */ }
    }

    function updateButton() {
        button.setAttribute("aria-pressed", String(muted));
        button.title = muted ? "Unmute lobby" : "Mute lobby";
    }
    updateButton();
    button.addEventListener("click", () => {
        muted = !muted;
        updateButton();
        try { view.localStorage.setItem(preference, String(muted)); } catch { /* Session only */ }
        if (muted) sync();
        else unlock();
    });
    for (const event of ["keydown", "pointerdown", "pointerup"]) view.addEventListener(event, unlock);
    doc.addEventListener("visibilitychange", sync);
    return {
        play, stopEffects,
        setActive(value) {
            active = value;
            sync();
        },
    };
}
