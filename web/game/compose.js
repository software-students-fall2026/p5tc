import { HEIGHT, WIDTH } from "./model.js";

// Coordinates are relative to the desk in the original 1672 × 941 painting.
const art = {
    props: "/art/lobby/compose_props_v001.png",
    pose: "/art/character/naturalist_compose_sprite_v001.png",
    turn: "/art/character/naturalist_turn_sprite_v001.png",
    right: "/art/character/naturalist_walk_right_sprite_v003.png",
    left: "/art/character/naturalist_walk_left_sprite_v002.png",
    back: "/art/character/naturalist_walk_back_sprite_v002.png",
};
const scale = 1672 * .1226 / 384;
const originX = 1160, originY = 440;

function ease(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
}

function pose(ctx, images, name, frame, x, y, angle = 0) {
    const columns = name === "right" || name === "left" ? 5 : 4;
    const [u, v] = name !== "turn" ? [192, 494] : frame === 3 ? [180, 482] : [214, 483];
    const paint = () => ctx.drawImage(images[name],
        frame % columns * 384, Math.floor(frame / columns) * 512, 384, 512,
        -u * scale, -v * scale, 384 * scale, 512 * scale);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (name === "pose" && frame === 5) {
        // Pivot only the sleeve about the shoulder to meet the nib.
        ctx.save();
        ctx.beginPath();
        ctx.rect(-120, -300, 145, 340);
        ctx.rect(25, -126, 80, 126);
        ctx.rect(25, -300, 80, 132);
        ctx.clip();
        paint();
        ctx.restore();
        ctx.translate(25, -144);
        ctx.rotate(-.48);
        ctx.translate(-25, 144);
        ctx.beginPath();
        ctx.rect(24, -175, 90, 48);
        ctx.clip();
    }
    paint();
    ctx.restore();
}

function shadow(ctx, x, y, radius) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius, 6);
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fill.addColorStop(0, "#4e2e1c88");
    fill.addColorStop(1, "#50291100");
    ctx.fillStyle = fill;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
}

function sitAndWrite(ctx, images, t, tuck) {
    const sit = ease((t - 2350) / 440);
    const reach = ease((t - 3020) / 370) - ease((t - 3430) / 400);
    const phase = Math.max(0, t - 3890) * .014;
    const x = 194 - 9 * tuck + 30 * reach + 1.5 * Math.sin(phase);
    const y = 313 + 23 * sit - 28 * tuck + 1.3 * Math.sin(phase * 2);
    const frame = t < 2500 ? 2 : t < 2690 ? 3 : t < 3080 ? 4 :
        t < 3240 ? 7 : t < 3510 ? 5 : t < 3740 ? 6 : 7;
    pose(ctx, images, "pose", frame, x, y, reach * .014);
    if (t < 3390) return;

    const lift = ease((t - 3390) / 200), dip = ease((t - 3590) / 320);
    const nibX = 300 - 42 * lift - 21 * dip + 5 * Math.sin(phase);
    const nibY = 140 - 3 * lift + 17 * dip + 2 * Math.sin(phase * 2);
    ctx.save();
    ctx.translate(nibX, nibY);
    ctx.rotate(-.21 * lift + .47 * dip + .09 * Math.sin(phase));
    ctx.drawImage(images.props, 384, 176, 96, 88, -20, -84, 96, 88);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(nibX, nibY);
    ctx.lineTo(nibX - 4, nibY + 7);
    ctx.strokeStyle = "#664624";
    ctx.lineWidth = 1.7;
    ctx.stroke();
}

function draw(ctx, images, start, t) {
    ctx.clearRect(-originX, -originY, 1672, 941);
    if (t < 800) {
        const p = ease((t - start.time) / (800 - start.time));
        const x = start.x + (86 - start.x) * p, y = start.y + (332 - start.y) * p;
        shadow(ctx, x, y, 48);
        if (t >= 730) pose(ctx, images, "turn", 3, x, y);
        else pose(ctx, images, start.x > 86 ? "left" : "right",
            Math.floor((t - start.time) / 76) % 10, x, y);
        return;
    }

    const pull = ease((t - 870) / 530), tuck = ease((t - 2790) / 440);
    const cx = 10 * pull - 9 * tuck, cy = 35 * pull - 28 * tuck;
    // Top row: exposed desk, cushion, backrest. Bottom row: wall and quill.
    const chair = column => ctx.drawImage(images.props, column * 144, 0, 144, 176,
        128 + cx, 160 + cy, 144, 176);
    if (pull > 0) {
        ctx.drawImage(images.props, 0, 0, 144, 176, 128, 160, 144, 176);
        shadow(ctx, 194 + cx, 310 + cy, 72);
        chair(1);
        if (t < 1580) chair(2);
    }
    if (t >= 3390) ctx.drawImage(images.props, 0, 176, 96, 88, 280, 56, 96, 88);
    if (t < 1510) {
        const x = 85 + 10 * pull, y = 332 + 35 * pull;
        shadow(ctx, x, y, 43);
        pose(ctx, images, "pose", 0, x, y);
    } else if (t < 2350) {
        const x = 95 + 99 * ease((t - 1510) / 840);
        const y = 367 - 54 * ease((t - 1510) / 660);
        shadow(ctx, x, y, 41);
        if (t < 1610) pose(ctx, images, "pose", 1, x, y);
        else if (t < 1780) pose(ctx, images, "turn", 3, x, y);
        else if (t < 2220) pose(ctx, images, "back", Math.floor((t - 1780) / 65), x, y);
        else pose(ctx, images, "turn", 4, x, y);
    } else sitAndWrite(ctx, images, t, tuck);

    // Once B steps behind the chair, the front rail covers the boots.
    if (t >= 1580) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(130, 222 + cy + 36 * ease((t - 2370) / 370), 160, 130);
        ctx.clip();
        chair(1);
        ctx.restore();
        chair(2);
    }
}

async function loadArt() {
    const images = {};
    await Promise.all(Object.entries(art).map(async ([name, src]) => {
        const image = new window.Image();
        image.src = src;
        await image.decode();
        images[name] = image;
    }));
    return images;
}

export async function playCompose(stage, canvas, player, signal, play = () => {}) {
    // Missing artwork must never block the editor.
    const images = await loadArt().catch(() => null);
    if (!images || signal.aborted) return false;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    const x = player.x * 1672 / WIDTH - originX;
    const y = player.y * 941 / HEIGHT - originY;
    const start = { x, y, time: 800 - Math.max(370, Math.abs(x - 86) * 7.3) };
    const began = window.performance.now();
    ctx.save();
    ctx.translate(originX, originY);
    canvas.hidden = false;
    try {
        return await new Promise((resolve, reject) => {
            let id, last;
            signal.addEventListener("abort", () => {
                window.cancelAnimationFrame(id);
                resolve(false);
            }, { once: true });
            function step(now) {
                try {
                    const t = start.time + Math.round((now - began) / 40) * 40;
                    if (t >= 5220) return resolve(true);
                    if (last !== t) {
                        draw(ctx, images, start, t);
                        if (t < 730 && t - start.time >= 380 &&
                            Math.floor((t - start.time) / 380) !== Math.floor((last - start.time) / 380)) play("step");
                        if (last < 2040 && t >= 2040 && t < 2220) play("step");
                        if (last < 3890 && t >= 3890 && t < 4010) play("quill");
                    }
                    last = t;
                    stage.style.opacity = String(1 - 2 * ease((t - 4960) / 520));
                    id = window.requestAnimationFrame(step);
                } catch (error) {
                    reject(error);
                }
            }
            step(began);
        });
    } finally {
        ctx.restore();
        canvas.hidden = true;
        stage.style.opacity = "";
    }
}
