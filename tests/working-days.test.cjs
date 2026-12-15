const test = require("node:test");
const assert = require("node:assert/strict");
const { countNorwegianWorkingDays } = require("../javascript/working-days.js");

test("counts weekdays inclusively and excludes Norwegian Easter holidays", () => {
    assert.deepEqual(
        countNorwegianWorkingDays("2024-03-28", "2024-04-02"),
        { workingDays: 1, weekdays: 4, publicHolidays: 3 }
    );
});

test("excludes a weekday public holiday and ignores weekend holidays", () => {
    assert.deepEqual(
        countNorwegianWorkingDays("2024-05-17", "2024-05-19"),
        { workingDays: 0, weekdays: 1, publicHolidays: 1 }
    );
});

test("counts reversed ranges the same as chronological ranges", () => {
    assert.deepEqual(
        countNorwegianWorkingDays("2024-04-02", "2024-03-28"),
        countNorwegianWorkingDays("2024-03-28", "2024-04-02")
    );
});

test("rejects invalid calendar dates", () => {
    assert.throws(() => countNorwegianWorkingDays("2024-02-30", "2024-03-01"), RangeError);
});
