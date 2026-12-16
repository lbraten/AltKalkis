(function () {
    let context = null;
    window.AltkalkisSound = {
        createChannel() {
            const voices = new Set();
            return {
                async unlock() {
                    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                    if (!AudioContextClass) throw new Error("Nettleseren støtter ikke lyd.");
                    if (!context) context = new AudioContextClass();
                    await context.resume();
                    if (context.state !== "running") throw new Error("Lyd er blokkert. Tillat lyd i nettleseren og prøv igjen.");
                },
                get currentTime() {
                    return context?.currentTime ?? 0;
                },
                tone(frequency = 880, start = context?.currentTime, duration = 0.18) {
                    if (!context || context.state !== "running") throw new Error("Lyd er ikke aktivert. Start verktøyet på nytt.");
                    const oscillator = context.createOscillator();
                    const gain = context.createGain();
                    oscillator.frequency.value = frequency;
                    gain.gain.setValueAtTime(0.001, start);
                    gain.gain.exponentialRampToValueAtTime(0.16, start + 0.005);
                    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
                    oscillator.connect(gain);
                    gain.connect(context.destination);
                    voices.add(oscillator);
                    oscillator.onended = () => {
                        voices.delete(oscillator);
                        oscillator.disconnect();
                        gain.disconnect();
                    };
                    oscillator.start(start);
                    oscillator.stop(start + duration + 0.01);
                },
                stop() {
                    voices.forEach((oscillator) => oscillator.stop());
                    voices.clear();
                },
            };
        },
    };
})();
