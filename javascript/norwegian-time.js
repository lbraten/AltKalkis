(function (root) {
    const timeZone = "Europe/Oslo";
    const formatter = new Intl.DateTimeFormat("en-GB", {
        timeZone, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    });
    const pad = (value) => String(value).padStart(2, "0");

    const parts = (date = new Date()) => Object.fromEntries(
        formatter.formatToParts(date)
            .filter((part) => part.type !== "literal")
            .map((part) => [part.type, Number(part.value)]),
    );
    const dateKey = (date = new Date()) => {
        const { year, month, day } = parts(date);
        return `${year}-${pad(month)}-${pad(day)}`;
    };
    const timeValue = (date = new Date(), seconds = false) => {
        const value = parts(date);
        return `${pad(value.hour)}:${pad(value.minute)}${seconds ? `:${pad(value.second)}` : ""}`;
    };
    const shiftDay = (date, days) => {
        const value = new Date(`${date}T12:00:00Z`);
        value.setUTCDate(value.getUTCDate() + days);
        return value.toISOString().slice(0, 10);
    };
    const possibleInstants = (date, time) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)) {
            throw new RangeError("Bruk en gyldig dato og 24-timersformatet TT:MM.");
        }
        const civil = Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}Z`);
        if (!Number.isFinite(civil) || new Date(civil).toISOString().slice(0, 10) !== date) {
            throw new RangeError("Ugyldig dato.");
        }
        // Both offsets must be tried when the clock is set back in October.
        const offsets = new Set([-36, 0, 36].map((hours) => {
            const instant = civil + hours * 3600000;
            const p = parts(instant);
            return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - instant;
        }));
        return Array.from(offsets, (offset) => civil - offset)
            .filter((instant) => dateKey(instant) === date && timeValue(instant, true) === (time.length === 5 ? `${time}:00` : time))
            .sort((a, b) => a - b);
    };
    const toTimestamp = (date, time) => {
        const [instant] = possibleInstants(date, time);
        if (instant === undefined) throw new RangeError("Klokkeslettet finnes ikke i norsk tid denne datoen (overgang til sommertid).");
        return instant;
    };
    const nextOccurrence = (time, now = Date.now()) => {
        const today = dateKey(now);
        const instants = possibleInstants(today, time);
        if (!instants.length && time > timeValue(now, true)) return toTimestamp(today, time);
        const next = instants.find((instant) => instant > now);
        return next ?? toTimestamp(shiftDay(today, 1), time);
    };

    const api = { timeZone, parts, dateKey, timeValue, shiftDay, toTimestamp, nextOccurrence };
    if (typeof module === "object" && module.exports) module.exports = api;
    else root.NorwegianTime = api;
})(globalThis);
