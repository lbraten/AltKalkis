document.addEventListener("DOMContentLoaded", () => {
    const card = document.getElementById("metronomeCard");
    if (!card) return;
    const bpmInput = document.getElementById("metronomeBpm");
    const meterInput = document.getElementById("metronomeMeter");
    const display = document.getElementById("metronomeDisplay");
    const beats = document.getElementById("metronomeBeats");
    const status = document.getElementById("metronomeStatus");
    const startButton = document.getElementById("startMetronomeBtn");
    const stopButton = document.getElementById("stopMetronomeBtn");
    const sound = window.AltkalkisSound.createChannel();
    let interval = null;
    let nextBeat = 0;
    let beat = 0;
    let pendingStart = 0;
    let visualTimers = [];

    const tempo = () => {
        const value = Number(bpmInput.value);
        if (!Number.isInteger(value) || value < 30 || value > 240) {
            throw new RangeError("Velg et helt tempo mellom 30 og 240 BPM.");
        }
        return value;
    };
    const renderBeats = () => {
        beats.replaceChildren(...Array.from({ length: Number(meterInput.value) }, () => {
            const dot = document.createElement("span");
            dot.className = "metronome-beat";
            return dot;
        }));
    };
    const stop = () => {
        pendingStart++;
        clearInterval(interval);
        interval = null;
        visualTimers.forEach(clearTimeout);
        visualTimers = [];
        sound.stop();
        startButton.disabled = false;
        stopButton.disabled = true;
        bpmInput.disabled = false;
        meterInput.disabled = false;
        Array.from(beats.children).forEach((dot) => dot.classList.remove("is-active"));
    };
    const schedule = () => {
        try {
            const bpm = tempo();
            const count = Number(meterInput.value);
            // Schedule against the audio clock rather than accumulating timer drift.
            if (nextBeat < sound.currentTime - 0.1) nextBeat = sound.currentTime;
            while (nextBeat < sound.currentTime + 0.1) {
                const currentBeat = beat;
                sound.tone(count > 1 && beat === 0 ? 1200 : 800, nextBeat, 0.035);
                const timer = setTimeout(() => {
                    Array.from(beats.children).forEach((dot, index) => dot.classList.toggle("is-active", index === currentBeat));
                    visualTimers = visualTimers.filter((id) => id !== timer);
                }, Math.max(0, (nextBeat - sound.currentTime) * 1000));
                visualTimers.push(timer);
                beat = (beat + 1) % count;
                nextBeat += 60 / bpm;
            }
        } catch (error) {
            stop();
            console.error("Metronomfeil:", error);
            status.textContent = error.message;
        }
    };
    startButton.addEventListener("click", async () => {
        const request = ++pendingStart;
        try {
            const bpm = tempo();
            startButton.disabled = true;
            stopButton.disabled = false;
            await sound.unlock();
            if (request !== pendingStart) return;
            beat = 0;
            nextBeat = sound.currentTime;
            bpmInput.disabled = true;
            meterInput.disabled = true;
            display.textContent = `${bpm} BPM`;
            status.textContent = "Metronomen spiller.";
            interval = setInterval(schedule, 25);
            schedule();
        } catch (error) {
            if (request !== pendingStart) return;
            stop();
            console.error("Metronomfeil:", error);
            status.textContent = error.message;
        }
    });
    stopButton.addEventListener("click", () => {
        stop();
        status.textContent = "Stoppet.";
    });
    bpmInput.addEventListener("input", () => {
        try {
            display.textContent = `${tempo()} BPM`;
            status.textContent = "Klar til start.";
        } catch (error) {
            status.textContent = error.message;
        }
    });
    meterInput.addEventListener("change", renderBeats);
    renderBeats();
});
