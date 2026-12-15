const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "javascript", "theme.js"), "utf8");

function setupTheme(storage, logger = console) {
    const root = { dataset: {} };
    const label = { textContent: "" };
    const button = new EventTarget();
    button.querySelector = () => label;
    button.setAttribute = (name, value) => { button[name] = value; };
    const document = new EventTarget();
    document.documentElement = root;
    document.querySelector = () => button;
    const window = new EventTarget();
    vm.runInNewContext(source, { document, window, localStorage: storage, Event, console: logger });
    document.dispatchEvent(new Event("DOMContentLoaded"));
    return { root, label, button, window };
}

test("theme toggle saves the selection and restores it on reload", () => {
    const values = new Map();
    const storage = {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
    };
    const page = setupTheme(storage);
    assert.equal(page.root.dataset.theme, "dark");
    page.button.dispatchEvent(new Event("click"));
    assert.equal(page.root.dataset.theme, "light");
    assert.equal(page.button["aria-label"], "Bytt til mørkt tema");
    assert.equal(values.get("altkalkis-theme"), "light");

    const reloaded = setupTheme(storage);
    assert.equal(reloaded.root.dataset.theme, "light");
    reloaded.button.dispatchEvent(new Event("click"));
    assert.equal(reloaded.root.dataset.theme, "dark");
    assert.equal(values.get("altkalkis-theme"), "dark");
});

test("theme follows changes made in another tab", () => {
    const page = setupTheme({ getItem: () => null, setItem: () => {} });
    let changes = 0;
    page.window.addEventListener("altkalkis:themechange", () => { changes += 1; });
    const event = new Event("storage");
    Object.defineProperties(event, {
        key: { value: "altkalkis-theme" },
        newValue: { value: "light" },
    });
    page.window.dispatchEvent(event);
    assert.equal(page.root.dataset.theme, "light");
    assert.equal(page.label.textContent, "Mørk modus");
    assert.equal(changes, 1);
});

test("theme remains usable when storage is unavailable", () => {
    const warnings = [];
    const storage = {
        getItem: () => { throw new Error("blocked"); },
        setItem: () => { throw new Error("blocked"); },
    };
    const page = setupTheme(storage, { warn: (...args) => warnings.push(args) });
    page.button.dispatchEvent(new Event("click"));
    assert.equal(page.root.dataset.theme, "light");
    assert.equal(warnings.length, 2);
});
