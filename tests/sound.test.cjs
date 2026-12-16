const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "..", "javascript", "sound.js"), "utf8");

function setupAudio(AudioContextClass) {
    const window = { AudioContext: AudioContextClass };
    vm.runInNewContext(source, { window });
    return window.AltkalkisSound;
}

test("timer and metronome channels can stop independently and release audio nodes", async () => {
    const oscillators = [];
    const gains = [];
    class AudioContext {
        constructor() { this.currentTime = 10; this.state = "suspended"; }
        async resume() { this.state = "running"; }
        createOscillator() {
            const node = {
                frequency: {}, connect() {}, disconnect() { this.disconnected = true; },
                start(at) { this.startsAt = at; },
                stop(at) { this.stopsAt = at ?? "now"; },
            };
            oscillators.push(node);
            return node;
        }
        createGain() {
            const node = {
                gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
                connect() {}, disconnect() { this.disconnected = true; },
            };
            gains.push(node);
            return node;
        }
    }
    const audio = setupAudio(AudioContext);
    const alarm = audio.createChannel();
    const metronome = audio.createChannel();
    await alarm.unlock();
    alarm.tone(880);
    metronome.tone(1200, 10.5, 0.035);
    assert.equal(oscillators[0].startsAt, 10);
    assert.equal(oscillators[1].startsAt, 10.5);
    alarm.stop();
    assert.equal(oscillators[0].stopsAt, "now");
    assert.notEqual(oscillators[1].stopsAt, "now");
    oscillators[0].onended();
    assert.equal(oscillators[0].disconnected, true);
    assert.equal(gains[0].disconnected, true);
    metronome.stop();
    assert.equal(oscillators[1].stopsAt, "now");
});

test("missing and blocked audio are reported instead of pretending sound is playing", async () => {
    await assert.rejects(setupAudio(undefined).createChannel().unlock(), /støtter ikke lyd/);
    const blocked = setupAudio(class {
        constructor() { this.state = "suspended"; }
        async resume() {}
    }).createChannel();
    await assert.rejects(blocked.unlock(), /Lyd er blokkert/);
    assert.throws(() => blocked.tone(), /ikke aktivert/);
});
