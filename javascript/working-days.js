((root) => {
    const createUtcDate = (year, month, day) => {
        const date = new Date(0);
        date.setUTCHours(0, 0, 0, 0);
        date.setUTCFullYear(year, month, day);
        return date;
    };

    const parseIsoDate = (value) => {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
        if (!match) throw new RangeError("Datoen må være i ISO-format.");

        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        const date = createUtcDate(year, month - 1, day);
        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
            throw new RangeError("Datoen er ugyldig.");
        }
        return date;
    };

    const easterSunday = (year) => {
        const a = year % 19;
        const b = Math.floor(year / 100);
        const c = year % 100;
        const d = Math.floor(b / 4);
        const e = b % 4;
        const f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4);
        const k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const month = Math.floor((h + l - 7 * m + 114) / 31);
        const day = ((h + l - 7 * m + 114) % 31) + 1;
        return createUtcDate(year, month - 1, day);
    };

    const toIsoDate = (date) => [
        String(date.getUTCFullYear()).padStart(4, "0"),
        String(date.getUTCMonth() + 1).padStart(2, "0"),
        String(date.getUTCDate()).padStart(2, "0"),
    ].join("-");

    const norwegianPublicHolidays = (year) => {
        const easter = easterSunday(year);
        const holidays = [
            createUtcDate(year, 0, 1),
            createUtcDate(year, 4, 1),
            createUtcDate(year, 4, 17),
            createUtcDate(year, 11, 25),
            createUtcDate(year, 11, 26),
        ];

        [-3, -2, 1, 39, 50].forEach((offset) => {
            const date = new Date(easter);
            date.setUTCDate(date.getUTCDate() + offset);
            holidays.push(date);
        });

        return new Set(holidays.map(toIsoDate));
    };

    const countNorwegianWorkingDays = (fromValue, toValue) => {
        let fromDate = parseIsoDate(fromValue);
        let toDate = parseIsoDate(toValue);
        if (fromDate > toDate) [fromDate, toDate] = [toDate, fromDate];

        const totalDays = Math.floor((toDate - fromDate) / 86400000) + 1;
        const fullWeeks = Math.floor(totalDays / 7);
        const remainingDays = totalDays % 7;
        let weekdays = fullWeeks * 5;

        for (let offset = 0; offset < remainingDays; offset += 1) {
            const dayOfWeek = (fromDate.getUTCDay() + offset) % 7;
            if (dayOfWeek !== 0 && dayOfWeek !== 6) weekdays += 1;
        }

        let publicHolidays = 0;
        for (let year = fromDate.getUTCFullYear(); year <= toDate.getUTCFullYear(); year += 1) {
            for (const holiday of norwegianPublicHolidays(year)) {
                const date = parseIsoDate(holiday);
                const dayOfWeek = date.getUTCDay();
                if (date >= fromDate && date <= toDate && dayOfWeek !== 0 && dayOfWeek !== 6) {
                    publicHolidays += 1;
                }
            }
        }

        return {
            workingDays: weekdays - publicHolidays,
            weekdays,
            publicHolidays,
        };
    };

    if (typeof module !== "undefined" && module.exports) {
        module.exports = { countNorwegianWorkingDays };
    }

    const fromInput = root.document && root.document.getElementById("workingDaysFrom");
    const toInput = root.document && root.document.getElementById("workingDaysTo");
    const result = root.document && root.document.getElementById("workingDaysResult");
    if (!fromInput || !toInput || !result) return;

    const updateResult = () => {
        if (!fromInput.value || !toInput.value) {
            result.textContent = "";
            return;
        }

        try {
            const counts = countNorwegianWorkingDays(fromInput.value, toInput.value);
            result.textContent = `Arbeidsdager: ${counts.workingDays} (ukedager: ${counts.weekdays}, helligdager på ukedager: ${counts.publicHolidays}).`;
        } catch (error) {
            result.textContent = error.message;
        }
    };

    fromInput.addEventListener("input", updateResult);
    toInput.addEventListener("input", updateResult);
})(typeof globalThis !== "undefined" ? globalThis : window);
