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
    const countdownEnabled = document.getElementById("metronomeCountdownEnabled");
    const countdownSettings = document.getElementById("metronomeCountdownSettings");
    const countdownHours = document.getElementById("metronomeCountdownHours");
    const countdownMinutes = document.getElementById("metronomeCountdownMinutes");
    const countdownDisplay = document.getElementById("metronomeCountdownDisplay");
    const sound = window.AltkalkisSound.createChannel();
    let interval = null;
    let countdownTimeout = null;
    let countdownDeadline = null;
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
    const countdownDuration = () => {
        const hours = Number(countdownHours.value || 0);
        const minutes = Number(countdownMinutes.value || 0);
        if (
            countdownHours.validity.badInput || countdownMinutes.validity.badInput ||
            !Number.isSafeInteger(hours) || hours < 0 ||
            !Number.isSafeInteger(minutes) || minutes < 0 || minutes > 59
        ) {
            throw new RangeError("Velg hele timer og 0–59 minutter for nedtellingen.");
        }
        const milliseconds = (hours * 60 + minutes) * 60000;
        if (!Number.isSafeInteger(milliseconds) || milliseconds <= 0 || !Number.isSafeInteger(Date.now() + milliseconds)) {
            throw new RangeError("Velg en gyldig varighet over 0 for nedtellingen.");
        }
        return milliseconds;
    };
    const showCountdown = (milliseconds) => {
        const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
        const hours = String(Math.floor(seconds / 3600)).padStart(2, "0");
        const minutes = String(Math.floor(seconds % 3600 / 60)).padStart(2, "0");
        const remainder = String(seconds % 60).padStart(2, "0");
        countdownDisplay.textContent = `${hours}:${minutes}:${remainder}`;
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
        clearTimeout(countdownTimeout);
        countdownTimeout = null;
        countdownDeadline = null;
        visualTimers.forEach(clearTimeout);
        visualTimers = [];
        sound.stop();
        startButton.disabled = false;
        stopButton.disabled = true;
        bpmInput.disabled = false;
        meterInput.disabled = false;
        countdownEnabled.disabled = false;
        countdownHours.disabled = false;
        countdownMinutes.disabled = false;
        Array.from(beats.children).forEach((dot) => dot.classList.remove("is-active"));
    };
    const finishCountdown = () => {
        stop();
        showCountdown(0);
        status.textContent = "Nedtellingen er ferdig. Metronomen er stoppet.";
        try {
            for (let i = 0; i < 3; i++) sound.tone(880, sound.currentTime + i * 0.3);
        } catch (error) {
            console.error("Metronomfeil:", error);
            status.textContent += ` ${error.message}`;
        }
    };
    const waitForCountdown = () => {
        const remaining = countdownDeadline - Date.now();
        if (remaining <= 0) {
            finishCountdown();
            return;
        }
        countdownTimeout = setTimeout(waitForCountdown, Math.min(remaining, 2147483647));
    };
    const schedule = () => {
        try {
            if (countdownDeadline !== null) {
                const remaining = countdownDeadline - Date.now();
                if (remaining <= 0) {
                    finishCountdown();
                    return;
                }
                showCountdown(remaining);
            }
            const bpm = tempo();
            const count = Number(meterInput.value);
            // Schedule against the audio clock rather than accumulating timer drift.
            if (nextBeat < sound.currentTime - 0.1) nextBeat = sound.currentTime;
            while (nextBeat < sound.currentTime + 0.1) {
                if (countdownDeadline !== null && Date.now() + (nextBeat - sound.currentTime) * 1000 >= countdownDeadline) break;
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
            const duration = countdownEnabled.checked ? countdownDuration() : null;
            startButton.disabled = true;
            stopButton.disabled = false;
            countdownEnabled.disabled = true;
            countdownHours.disabled = true;
            countdownMinutes.disabled = true;
            await sound.unlock();
            if (request !== pendingStart) return;
            sound.stop();
            beat = 0;
            nextBeat = sound.currentTime;
            bpmInput.disabled = true;
            meterInput.disabled = true;
            display.textContent = `${bpm} BPM`;
            status.textContent = "Metronomen spiller.";
            if (duration !== null) {
                countdownDeadline = Date.now() + duration;
                showCountdown(duration);
                waitForCountdown();
            }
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
    countdownEnabled.addEventListener("change", () => {
        countdownSettings.hidden = !countdownEnabled.checked;
    });
    renderBeats();
});
