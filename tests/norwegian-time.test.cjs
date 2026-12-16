const test = require("node:test");
const assert = require("node:assert/strict");
const time = require("../javascript/norwegian-time.js");

test("Norwegian clock and date use Oslo rather than the host timezone", () => {
    assert.equal(time.timeValue(new Date("2026-01-01T23:15:00Z")), "00:15");
    assert.equal(time.dateKey(new Date("2026-01-01T23:15:00Z")), "2026-01-02");
    assert.equal(time.timeValue(new Date("2026-07-01T10:15:00Z")), "12:15");
});

test("entered clock times use the winter or summer offset for the selected date", () => {
    assert.equal(new Date(time.toTimestamp("2026-01-15", "12:30")).toISOString(), "2026-01-15T11:30:00.000Z");
    assert.equal(new Date(time.toTimestamp("2026-07-15", "12:30")).toISOString(), "2026-07-15T10:30:00.000Z");
    assert.throws(() => time.toTimestamp("2026-03-29", "02:30"), /finnes ikke/);
    assert.throws(() => time.toTimestamp("2026-02-30", "12:00"), /Ugyldig dato/);
    assert.throws(() => time.toTimestamp("2026-01-01", "24:00"), /24-timersformatet/);
});

test("countdown rolls over midnight using the next Norwegian calendar day", () => {
    const now = Date.parse("2026-12-31T23:30:00Z");
    assert.equal(new Date(time.nextOccurrence("00:15", now)).toISOString(), "2027-01-01T23:15:00.000Z");
});

test("countdown crosses DST using elapsed time, not 24-hour day arithmetic", () => {
    const spring = Date.parse("2026-03-28T23:30:00Z");
    assert.equal(time.nextOccurrence("03:30", spring) - spring, 2 * 3600000);
    const autumn = Date.parse("2026-10-24T22:30:00Z");
    assert.equal(time.nextOccurrence("03:30", autumn) - autumn, 4 * 3600000);
    assert.throws(() => time.nextOccurrence("02:30", spring), /finnes ikke/);
});

test("repeated autumn clock time selects the next actual occurrence", () => {
    const beforeFirst = Date.parse("2026-10-24T23:00:00Z");
    const between = Date.parse("2026-10-25T00:45:00Z");
    assert.equal(new Date(time.nextOccurrence("02:30", beforeFirst)).toISOString(), "2026-10-25T00:30:00.000Z");
    assert.equal(new Date(time.nextOccurrence("02:30", between)).toISOString(), "2026-10-25T01:30:00.000Z");
});
