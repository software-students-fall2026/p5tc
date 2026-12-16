import { HEIGHT, WIDTH } from "./model.js";

const art = {
    pages: "/art/lobby/archive_pages_v001.png",
    reach: "/art/character/naturalist_compose_sprite_v001.png",
    left: "/art/character/naturalist_walk_left_sprite_v002.png",
    right: "/art/character/naturalist_walk_right_sprite_v003.png",
    turn: "/art/character/naturalist_turn_sprite_v001.png",
};

// Use the same painting coordinates, foot anchor and sprite scale as Compose.
const x = 189, y = 758;
const scale = 1672 * .1226 / 384;

function pose(ctx, image, frame, px, py, columns = 4, u = 192, v = 494) {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(48, 7);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, "#53321688");
    shadow.addColorStop(1, "#53321600");
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    ctx.drawImage(image, frame % columns * 384, Math.floor(frame / columns) * 512,
        384, 512, px - u * scale, py - v * scale, 384 * scale, 512 * scale);
}

function draw(ctx, images, start, t) {
    ctx.clearRect(0, 0, 1672, 941);
    if (t < 1600) {
        const p = t / 1600;
        pose(ctx, start.x < x ? images.right : images.left,
            Math.floor(t / 76) % 10, start.x + (x - start.x) * p, start.y + (y - start.y) * p, 5);
    } else if (t < 1720) {
        if (start.x < x) pose(ctx, images.turn, 3, x, y, 4, 180, 482);
        else pose(ctx, images.turn, 5, x, y, 4, 185, 483);
    } else if (t < 1840) {
        pose(ctx, images.turn, 4, x, y, 4, 214, 483);
    } else {
        // Two 23-frame gestures. Each sheet lifts on frame 7 and settles on 19.
        const elapsed = (t - 1840) / 40;
        const cycle = Math.floor(elapsed / 23), beat = elapsed % 23;
        const page = cycle >= 2 ? 25 : cycle * 13 + Math.min(12, Math.max(-1, beat - 7));
        if (page >= 0) {
            ctx.drawImage(images.pages, page % 5 * 256, Math.floor(page / 5) * 160,
                256, 160, 192, 460, 256, 160);
        }
        const arm = cycle >= 2 ? 2 : beat < 5 ? 1 : beat < 12 ? 0 : beat < 16 ? 1 : 2;
        pose(ctx, images.reach, arm, x, y);
    }
}

export async function playArchive(canvas, player, signal, play = () => {}) {
    const images = {};
    try {
        await Promise.all(Object.entries(art).map(async ([name, src]) => {
            const image = new window.Image();
            image.src = src;
            await image.decode();
            images[name] = image;
        }));
    } catch {
        return false; // A missing sheet should never block access to the archive.
    }
    const ctx = canvas.getContext("2d");
    if (!ctx || signal.aborted) return false;
    const start = { x: player.x * 1672 / WIDTH, y: player.y * 941 / HEIGHT };
    const began = window.performance.now();
    canvas.hidden = false;
    try {
        return await new Promise((resolve, reject) => {
            let id, last;
            signal.addEventListener("abort", () => {
                window.cancelAnimationFrame(id);
                resolve(false);
            }, { once: true });
            function step(now) {
                const t = Math.max(0, Math.floor((now - began) / 40)) * 40;
                if (t >= 4160) return resolve(true);
                try {
                    if (last !== t) {
                        draw(ctx, images, start, t);
                        if (t < 1600 && t >= 380 && Math.floor(t / 380) !== Math.floor(last / 380)) play("step");
                        for (let cycle = 0; cycle < 2; cycle++) {
                            const lift = 1840 + (cycle * 23 + 7) * 40;
                            if (last < lift && t >= lift && t < lift + 120) play("page" + cycle);
                        }
                    }
                    last = t;
                    id = window.requestAnimationFrame(step);
                } catch (error) {
                    reject(error);
                }
            }
            step(began);
        });
    } finally {
        canvas.hidden = true;
    }
}
