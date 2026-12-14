import { connections, FIELDS, graphPositions, owns } from "./model.js";

const SVG = "http://www.w3.org/2000/svg";
const art = name => "/art/creatures/" + encodeURIComponent(name);
const titles = {
    archive: "Field Archives", overview: "Field Notes", relations: "Relationships",
    reading: "Field Record", compose: "Compose a Field Record",
    picker: "Choose a Creature", note: "Connection Notes",
};

export function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children.filter(child => child != null));
    return node;
}

export function button(label, action, attrs = {}) {
    const node = el("button", { type: "button", ...attrs }, label);
    node.addEventListener("click", action);
    return node;
}

function number(item) { return String(item.archive_number).padStart(3, "0"); }

function card(item, action, selected = false) {
    const contents = [
        el("img", { src: art(item.portrait), alt: "", draggable: "false" }),
        el("span", { class: "specimen-number" }, number(item)),
        el("span", { class: "specimen-name" }, item.name),
    ];
    const style = { class: "card" + (selected ? " selected" : "") };
    const node = action ? button("", action, { ...style, "aria-label": number(item) + " " + item.name })
        : el("div", style);
    node.append(...contents);
    return node;
}

function scroll(...contents) {
    return el("div", { class: "scroll", "data-scroll": "" }, ...contents);
}

function section(label, content) {
    return el("section", { class: "record-section" }, el("h2", {}, label),
        el("p", {}, content));
}

function header(page, item, owner, act) {
    const name = page.name === "compose" && item ? "Edit Field Record" : titles[page.name];
    const actions = el("div", { class: "actions" });
    if (["overview", "reading"].includes(page.name) && owner) {
        actions.append(button("Edit entry", () => act("edit", item.id)));
    }
    if (["overview", "reading", "relations"].includes(page.name)) {
        actions.append(button("Archive", () => act("archive")));
    }
    return el("header", { class: "page-header" },
        button("‹  Back", () => act("back")), el("h1", { tabindex: "-1" }, name), actions);
}

function collection(items, act, picker, draft) {
    const used = new Set(draft?.values.links.map(link => link.target));
    const available = picker ? items.filter(item => item.id !== draft.key && !used.has(item.id)) : items;
    return scroll(el("div", { class: "cabinet" }, ...(available.length
        ? available.map(item => card(item, () => act(picker ? "connect" : "overview", item.id)))
        : [el("p", { class: "empty" }, "No additional creatures available.")])));
}

function specimen(item) {
    return el("div", { class: "specimen" },
        el("img", { src: art(item.portrait), alt: item.name + " portrait" }),
        el("div", {}, el("span", { class: "eyebrow" }, "Specimen " + number(item)),
            el("h2", {}, item.name), el("p", { class: "byline" }, "Recorded by " + item.author)));
}

function overview(item, items, act) {
    const graph = network(item, items, { index: 0 }, act, true);
    const left = el("section", { class: "preview-panel graph-preview" }, graph,
        button("Explore relationships", () => act("relations", item.id), { class: "panel-link" }));
    const right = el("section", { class: "preview-panel reading-preview" },
        scroll(specimen(item), section("Habitat", item.habitat), section("Habits", item.habits),
            section("Description", item.description), outgoingNotes(item, items, act)),
        button("Read full entry", () => act("reading", item.id), { class: "panel-link" }));
    right.addEventListener("click", event => {
        if (!event.target.closest("button") && document.getSelection()?.isCollapsed !== false) {
            act("reading", item.id);
        }
    });
    return el("div", { class: "overview-panels" }, left, right);
}

function svg(tag, attrs) {
    const node = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
}

function arrowhead(center, [x, y], direction, fraction) {
    const dx = x - center[0];
    const dy = y - center[1];
    const length = Math.hypot(dx, dy);
    const ux = direction * dx / length;
    const uy = direction * dy / length;
    const px = center[0] + dx * fraction;
    const py = center[1] + dy * fraction;
    const points = [
        [px + ux * 8, py + uy * 8],
        [px - ux * 8 - uy * 5, py - uy * 8 + ux * 5],
        [px - ux * 8 + uy * 5, py - uy * 8 - ux * 5],
    ];
    return svg("polygon", { points: points.map(point => point.join(",")).join(" ") });
}

function network(item, items, page, act, preview = false) {
    const group = [...connections(items, item.id)].filter(([id]) => items.some(row => row.id === id));
    const count = Math.max(1, Math.ceil(group.length / 8));
    const index = Math.min(page.index, count - 1);
    const neighbors = group.slice(index * 8, (index + 1) * 8);
    const panel = el("div", { class: preview ? "graph compact" : "graph" });
    const drawing = svg("svg", { viewBox: "0 0 1000 620", preserveAspectRatio: "none", "aria-hidden": "true" });
    panel.append(drawing);
    const center = [500, 310];
    function place(node, x, y) {
        node.style.left = x / 10 + "%";
        node.style.top = y / 6.2 + "%";
        panel.append(node);
    }
    const positions = graphPositions(neighbors.length);
    for (const [i, [id, edges]] of neighbors.entries()) {
        const [x, y] = positions[i];
        const other = items.find(row => row.id === id);
        drawing.append(svg("line", { x1: center[0], y1: center[1], x2: x, y2: y }));
        for (const edge of edges) {
            const direction = edge.source === item.id ? 1 : -1;
            const fraction = edges.length > 1 ? 0.55 + direction * 0.085 : 0.55;
            drawing.append(arrowhead(center, [x, y], direction, fraction));
        }
        place(card(other, preview ? null : () => act("overview", id)), x, y);
    }
    place(card(item, null, true), ...center);
    if (!neighbors.length) panel.append(el("p", { class: "graph-empty" }, "No connections yet"));
    if (preview) return panel;
    const footer = el("footer", { class: "graph-footer" },
        button("Read full entry", () => act("reading", item.id)));
    if (count > 1) {
        footer.append(button("Previous", () => act("page", index - 1), index === 0 ? { disabled: "" } : {}),
            el("span", {}, `${index + 1} / ${count}`),
            button("Next", () => act("page", index + 1), index === count - 1 ? { disabled: "" } : {}));
    }
    return el("div", { class: "graph-page" }, panel, footer);
}

function outgoingNotes(item, items, act) {
    const notes = el("section", { class: "record-section profile-connections" },
        el("h2", {}, "Outgoing connections"));
    for (const { target, description } of item.outgoing) {
        const next = items.find(row => row.id === target);
        if (!next) continue;
        notes.append(el("article", { class: "profile-connection" },
            el("h3", {}, button("To " + next.name, () => act("overview", target))),
            el("p", {}, description || "No record yet")));
    }
    if (notes.children.length === 1) notes.append(el("p", {}, "No connections yet"));
    return notes;
}

function reading(item, items, act) {
    return scroll(el("article", { class: "record" },
        specimen(item), section("Habitat", item.habitat), section("Habits", item.habits),
        section("Description", item.description), section("Tags", item.tags.join(" · ") || "None"),
        outgoingNotes(item, items, act)));
}

function editor(draft, items, act) {
    const form = el("form", { class: "editor" });
    const values = draft.values;
    const fields = el("div", { class: "fields" });
    for (const [field, limit] of Object.entries(FIELDS)) {
        const control = el(["description", "habits"].includes(field) ? "textarea" : "input",
            { name: field, maxlength: limit, ...(field === "tags" ? {} : { required: "" }) });
        control.value = values[field];
        control.addEventListener("input", () => { values[field] = control.value; });
        const label = field === "tags" ? "Tags (comma separated)" : field[0].toUpperCase() + field.slice(1);
        fields.append(el("label", {}, label, control));
    }
    const portraitList = el("div", { class: "portraits" });
    for (const portrait of [...new Set(items.map(item => item.portrait))].sort()) {
        const name = items.find(item => item.portrait === portrait)?.name;
        const label = portrait === "unknown_portrait_v001.png" ? "Unknown creature" : name;
        const choice = button("", () => act("portrait", portrait), {
            "data-portrait": portrait, "aria-pressed": String(values.portrait === portrait),
            "aria-label": label, title: label,
        });
        choice.append(el("img", { src: art(portrait), alt: "" }));
        portraitList.append(choice);
    }
    const links = el("section", { class: "draft-links" }, el("div", { class: "draft-links-title" },
        el("h2", {}, "Outgoing connections"), button("+ Add connection", () => act("picker"))));
    for (const link of values.links) {
        const animal = items.find(item => item.id === link.target);
        links.append(el("div", { class: "connection-row" },
            el("div", {}, el("strong", {}, animal.name),
                el("p", { class: "excerpt" }, link.description || "No record yet")),
            button("Edit notes", () => act("note", link.target)),
            button("Remove", () => act("remove", link.target))));
    }
    form.append(el("div", { class: "editor-columns" }, fields,
        el("div", {}, el("h2", {}, "Portrait"), portraitList, links)),
        el("button", { type: "submit", class: "save" }, "Save entry"));
    form.addEventListener("submit", event => act("save", event));
    return scroll(form);
}

function editNote(draft, item, act) {
    const link = draft.values.links.find(row => row.target === item.id);
    const text = el("textarea", { maxlength: 500, rows: 7 });
    text.value = link.description;
    const form = el("form", { class: "note-form" }, card(item),
        el("div", {}, el("label", {}, "Description (optional)", text),
            el("div", { class: "note-actions" }, button("Clear text", () => { text.value = ""; text.focus(); }),
                el("button", { type: "submit" }, "Confirm"))));
    form.addEventListener("submit", event => {
        event.preventDefault();
        act("confirmNote", item.id, text.value);
    });
    return scroll(form);
}

export function renderPage(state, act) {
    const { items, actor, draft, nav } = state;
    const page = nav.page;
    const item = items.find(row => row.id === page.key);
    const title = header(page, item, owns(item, actor), act);
    let content;
    switch (page.name) {
    case "archive": case "picker": content = collection(items, act, page.name === "picker", draft); break;
    case "overview": content = overview(item, items, act); break;
    case "reading": content = reading(item, items, act); break;
    case "relations": content = network(item, items, page, act); break;
    case "compose": content = editor(draft, items, act); break;
    case "note": content = editNote(draft, item, act); break;
    default: throw new Error("Unknown page: " + page.name);
    }
    return el("div", { class: "page " + page.name }, title, content);
}
