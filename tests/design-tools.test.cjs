const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeHex, makePalette, contrastRatio, gradientValue, shadowValue } = require("../javascript/design-tools.js");

test("normalizes short and long hex colors and rejects invalid input", () => {
    assert.equal(normalizeHex(" abc "), "#AABBCC");
    assert.equal(normalizeHex("#7c3aed"), "#7C3AED");
    assert.equal(normalizeHex("#abcd"), null);
    assert.equal(normalizeHex("#xyzxyz"), null);
});

test("palette keeps the base color and generates distinct harmonic shade scales", () => {
    const palette = makePalette("#FF0000", "complementary");
    assert.equal(palette.length, 2);
    assert.equal(palette[0].shades.length, 10);
    assert.equal(palette[0].shades.find((shade) => shade.step === 500).hex, "#FF0000");
    assert.equal(palette[1].shades.find((shade) => shade.step === 500).hex, "#00FFFF");
    assert.equal(makePalette("#7C3AED", "triadic").length, 3);
    assert.equal(makePalette("#888888", "analogous")[1].shades[5].hex, "#888888");
});

test("contrast uses WCAG luminance and unrounded thresholds", () => {
    assert.equal(contrastRatio("#000000", "#FFFFFF"), 21);
    assert.equal(contrastRatio("#FFFFFF", "#FFFFFF"), 1);
    assert.ok(contrastRatio("#777777", "#FFFFFF") < 4.5);
    assert.ok(contrastRatio("#767676", "#FFFFFF") >= 4.5);
    assert.equal(contrastRatio("#123456", "#FFFFFF"), contrastRatio("#FFFFFF", "#123456"));
});

test("generates CSS values for gradients and inset shadows", () => {
    assert.equal(gradientValue("linear", 135, "#000000", "#FFFFFF"), "linear-gradient(135deg, #000000 0%, #FFFFFF 100%)");
    assert.equal(gradientValue("radial", 135, "#000000", "#FFFFFF"), "radial-gradient(circle, #000000 0%, #FFFFFF 100%)");
    assert.equal(shadowValue("#123456", -4, 8, 12, -2, 25, true), "inset -4px 8px 12px -2px rgba(18, 52, 86, 0.25)");
    assert.equal(shadowValue("#000000", 0, 0, 0, 0, 0, false), "0px 0px 0px 0px rgba(0, 0, 0, 0)");
});
