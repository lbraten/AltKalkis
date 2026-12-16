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
            this.validity = { badInput: false };
            this.classList = { remove() {}, toggle() {} };
        }
        addEventListener(type, handler) { this.handlers[type] = handler; }
        replaceChildren(...children) { this.children = children; }
        async fire(type) { await this.handlers[type](); }
    }
    const ids = [
        "metronomeCard", "metronomeBpm", "metronomeMeter", "metronomeDisplay",
        "metronomeBeats", "metronomeStatus", "startMetronomeBtn", "stopMetronomeBtn",
        "metronomeCountdownEnabled", "metronomeCountdownSettings", "metronomeCountdownHours",
        "metronomeCountdownMinutes", "metronomeCountdownDisplay",
    ];
    const elements = Object.fromEntries(ids.map((id) => [id, new Element()]));
    elements.metronomeBpm.value = "120";
    elements.metronomeMeter.value = "4";
    elements.metronomeCountdownHours.value = "0";
    elements.metronomeCountdownMinutes.value = "10";
    const tones = [];
    const sound = {
        currentTime: 0, async unlock() {},
        tone(frequency, at) { tones.push({ frequency, at }); },
        stop() { this.stopped = true; },
    };
    const intervals = new Map();
    const timeouts = new Map();
    let timerId = 0;
    let now = 0;
    class FakeDate extends Date {
        static now() { return now; }
    }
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
        Date: FakeDate,
        console: { error() {} },
    });
    return { elements, sound, tones, intervals, timeouts, setNow: (value) => { now = value; } };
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

test("optional countdown stops the metronome and sounds an alert at the deadline", async () => {
    const { elements, sound, tones, intervals, setNow } = setupMetronome();
    elements.metronomeCountdownEnabled.checked = true;
    await elements.metronomeCountdownEnabled.fire("change");
    assert.equal(elements.metronomeCountdownSettings.hidden, false);
    elements.metronomeCountdownHours.value = "1";
    elements.metronomeCountdownMinutes.value = "30";
    await elements.startMetronomeBtn.fire("click");
    assert.equal(elements.metronomeCountdownDisplay.textContent, "01:30:00");
    assert.equal(elements.metronomeCountdownEnabled.disabled, true);
    const schedule = Array.from(intervals.values())[0];
    setNow(5399000);
    sound.currentTime = 5399;
    schedule();
    assert.equal(elements.metronomeCountdownDisplay.textContent, "00:00:01");
    setNow(5400000);
    sound.currentTime = 5400;
    schedule();
    assert.equal(elements.metronomeCountdownDisplay.textContent, "00:00:00");
    assert.match(elements.metronomeStatus.textContent, /ferdig/);
    assert.equal(intervals.size, 0);
    assert.equal(elements.metronomeCountdownEnabled.disabled, false);
    assert.deepEqual(tones.slice(-3).map((tone) => tone.frequency), [880, 880, 880]);
});

test("countdown validates duration and manual stop cancels the alert", async () => {
    const { elements, tones, intervals, timeouts } = setupMetronome();
    elements.metronomeCountdownEnabled.checked = true;
    elements.metronomeCountdownMinutes.value = "60";
    await elements.startMetronomeBtn.fire("click");
    assert.match(elements.metronomeStatus.textContent, /0–59/);
    assert.equal(intervals.size, 0);
    elements.metronomeCountdownMinutes.value = "0";
    await elements.startMetronomeBtn.fire("click");
    assert.match(elements.metronomeStatus.textContent, /over 0/);
    elements.metronomeCountdownMinutes.value = "1";
    await elements.startMetronomeBtn.fire("click");
    await elements.stopMetronomeBtn.fire("click");
    assert.equal(intervals.size, 0);
    assert.equal(timeouts.size, 0);
    assert.equal(tones.some((tone) => tone.frequency === 880), false);
    assert.equal(elements.metronomeStatus.textContent, "Stoppet.");
});

test("countdown timeout finishes even when the metronome scheduler is delayed", async () => {
    const { elements, intervals, timeouts, tones, setNow } = setupMetronome();
    elements.metronomeCountdownEnabled.checked = true;
    elements.metronomeCountdownHours.value = "";
    elements.metronomeCountdownMinutes.value = "1";
    await elements.startMetronomeBtn.fire("click");
    const timeout = Array.from(timeouts.values())[0];
    setNow(60000);
    timeout();
    assert.equal(elements.metronomeCountdownDisplay.textContent, "00:00:00");
    assert.equal(intervals.size, 0);
    assert.deepEqual(tones.slice(-3).map((tone) => tone.frequency), [880, 880, 880]);
});
