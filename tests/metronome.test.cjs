const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "..", "javascript", "metronome.js"), "utf8");

function setupMetronome() {
    class Element {
        constructor(value = "") {
            this.value = value;
            this.children = [];
            this.handlers = {};
            this.classList = { remove() {}, toggle() {} };
        }
        addEventListener(type, handler) { this.handlers[type] = handler; }
        replaceChildren(...children) { this.children = children; }
        async fire(type) { await this.handlers[type](); }
    }
    const ids = [
        "metronomeCard", "metronomeBpm", "metronomeMeter", "metronomeDisplay",
        "metronomeBeats", "metronomeStatus", "startMetronomeBtn", "stopMetronomeBtn",
    ];
    const elements = Object.fromEntries(ids.map((id) => [id, new Element()]));
    elements.metronomeBpm.value = "120";
    elements.metronomeMeter.value = "4";
    const tones = [];
    const sound = {
        currentTime: 0, async unlock() {},
        tone(frequency, at) { tones.push({ frequency, at }); },
        stop() { this.stopped = true; },
    };
    const intervals = new Map();
    const timeouts = new Map();
    let timerId = 0;
    const document = {
        getElementById: (id) => elements[id],
        createElement: () => new Element(),
        addEventListener: (type, callback) => callback(),
    };
    vm.runInNewContext(source, {
        document, window: { AltkalkisSound: { createChannel: () => sound } },
        setInterval: (callback) => { intervals.set(++timerId, callback); return timerId; },
        clearInterval: (id) => intervals.delete(id),
        setTimeout: (callback) => { timeouts.set(++timerId, callback); return timerId; },
        clearTimeout: (id) => timeouts.delete(id),
        console: { error() {} },
    });
    return { elements, sound, tones, intervals, timeouts };
}

test("metronome schedules exact BPM against the audio clock and accents the first beat", async () => {
    const { elements, sound, tones, intervals, timeouts } = setupMetronome();
    await elements.startMetronomeBtn.fire("click");
    const schedule = Array.from(intervals.values())[0];
    for (const time of [0.45, 0.95, 1.45, 1.95]) {
        sound.currentTime = time;
        schedule();
    }
    assert.deepEqual(tones.map((tone) => tone.at), [0, 0.5, 1, 1.5, 2]);
    assert.deepEqual(tones.map((tone) => tone.frequency), [1200, 800, 800, 800, 1200]);
    await elements.stopMetronomeBtn.fire("click");
    assert.equal(intervals.size, 0);
    assert.equal(timeouts.size, 0);
    assert.equal(sound.stopped, true);
    assert.equal(elements.startMetronomeBtn.disabled, false);
});

test("metronome rejects invalid BPM and reports blocked audio with usable controls", async () => {
    const { elements, sound, tones, intervals } = setupMetronome();
    elements.metronomeBpm.value = "0";
    await elements.startMetronomeBtn.fire("click");
    assert.match(elements.metronomeStatus.textContent, /30 og 240/);
    assert.equal(tones.length, 0);
    elements.metronomeBpm.value = "120";
    sound.unlock = async () => { throw new Error("Lyd er blokkert."); };
    await elements.startMetronomeBtn.fire("click");
    assert.equal(elements.metronomeStatus.textContent, "Lyd er blokkert.");
    assert.equal(intervals.size, 0);
    assert.equal(elements.startMetronomeBtn.disabled, false);
    assert.equal(elements.stopMetronomeBtn.disabled, true);
});
