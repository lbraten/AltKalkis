const DesignTools = (() => {
    const shadeSteps = [
        [50, 0.95], [100, 0.9], [200, 0.75], [300, 0.6], [400, 0.35],
        [500, 0], [600, -0.2], [700, -0.4], [800, -0.6], [900, -0.8],
    ];
    const harmonies = {
        monochrome: [0],
        analogous: [0, -30, 30],
        complementary: [0, 180],
        triadic: [0, 120, 240],
    };

    const normalizeHex = (value) => {
        let hex = value.trim().replace(/^#/, "");
        if (/^[0-9a-f]{3}$/i.test(hex)) hex = [...hex].map((character) => character + character).join("");
        return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toUpperCase()}` : null;
    };

    const hexToRgb = (hex) => [
        parseInt(hex.slice(1, 3), 16),
        parseInt(hex.slice(3, 5), 16),
        parseInt(hex.slice(5, 7), 16),
    ];

    const rgbToHex = (rgb) => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("").toUpperCase()}`;

    const rotateHue = (hex, degrees) => {
        if (degrees === 0) return hex;
        const [red, green, blue] = hexToRgb(hex).map((value) => value / 255);
        const max = Math.max(red, green, blue);
        const min = Math.min(red, green, blue);
        const delta = max - min;
        const lightness = (max + min) / 2;
        if (delta === 0) return hex;
        const saturation = delta / (1 - Math.abs(2 * lightness - 1));
        let hue;
        if (max === red) hue = (green - blue) / delta;
        else if (max === green) hue = (blue - red) / delta + 2;
        else hue = (red - green) / delta + 4;
        hue = ((hue * 60 + degrees) % 360 + 360) % 360;
        const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
        const middle = chroma * (1 - Math.abs((hue / 60) % 2 - 1));
        const offset = lightness - chroma / 2;
        let channels;
        if (hue < 60) channels = [chroma, middle, 0];
        else if (hue < 120) channels = [middle, chroma, 0];
        else if (hue < 180) channels = [0, chroma, middle];
        else if (hue < 240) channels = [0, middle, chroma];
        else if (hue < 300) channels = [middle, 0, chroma];
        else channels = [chroma, 0, middle];
        return rgbToHex(channels.map((value) => (value + offset) * 255));
    };

    const makePalette = (hex, mode) => harmonies[mode].map((degrees, index) => {
        const color = rotateHue(hex, degrees);
        const rgb = hexToRgb(color);
        return {
            name: ["primary", "secondary", "tertiary"][index],
            shades: shadeSteps.map(([step, mix]) => ({
                step,
                hex: rgbToHex(rgb.map((channel) => mix >= 0
                    ? channel + (255 - channel) * mix
                    : channel * (1 + mix))),
            })),
        };
    });

    const contrastRatio = (first, second) => {
        const luminance = (hex) => {
            const channels = hexToRgb(hex).map((channel) => {
                const value = channel / 255;
                return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
            });
            return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
        };
        const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
        return (values[0] + 0.05) / (values[1] + 0.05);
    };

    const gradientValue = (type, angle, start, end) => type === "radial"
        ? `radial-gradient(circle, ${start} 0%, ${end} 100%)`
        : `linear-gradient(${angle}deg, ${start} 0%, ${end} 100%)`;

    const shadowValue = (hex, x, y, blur, spread, opacity, inset) => {
        const [red, green, blue] = hexToRgb(hex);
        return `${inset ? "inset " : ""}${x}px ${y}px ${blur}px ${spread}px rgba(${red}, ${green}, ${blue}, ${opacity / 100})`;
    };

    const init = (copyTextToClipboard) => {
        const byId = (id) => document.getElementById(id);
        const setupColors = (card, render) => {
            const controls = [...card.querySelectorAll("[data-design-color]")];
            controls.forEach((control) => {
                const input = control.querySelector("[data-hex]");
                const picker = control.querySelector("[data-picker]");
                input.addEventListener("input", () => {
                    const hex = normalizeHex(input.value);
                    input.setAttribute("aria-invalid", hex ? "false" : "true");
                    if (hex) picker.value = hex;
                    render();
                });
                picker.addEventListener("input", () => {
                    input.value = picker.value.toUpperCase();
                    input.setAttribute("aria-invalid", "false");
                    render();
                });
            });
            return () => controls.map((control) => normalizeHex(control.querySelector("[data-hex]").value));
        };
        const setOutput = (id, value) => {
            const output = byId(id);
            output.value = value;
            const button = document.querySelector(`[data-copy-design="${id}"]`);
            button.disabled = !value;
            button.nextElementSibling.textContent = "";
        };
        document.querySelectorAll("[data-copy-design]").forEach((button) => {
            button.addEventListener("click", async () => {
                const copied = await copyTextToClipboard(byId(button.dataset.copyDesign).value);
                button.nextElementSibling.textContent = copied ? "Kopiert." : "Kunne ikke kopiere. Marker og kopier teksten selv.";
            });
        });

        const paletteCard = byId("designPaletteCard");
        const paletteSwatches = byId("designPaletteSwatches");
        const paletteMode = byId("designPaletteMode");
        const renderPalette = () => {
            const [base] = paletteColors();
            byId("designPaletteError").textContent = base ? "" : "Bruk en gyldig HEX-farge, for eksempel #7C3AED.";
            paletteSwatches.replaceChildren();
            if (!base) {
                setOutput("designPaletteCss", "");
                return;
            }
            const palette = makePalette(base, paletteMode.value);
            const lines = [];
            palette.forEach((group, index) => {
                const container = document.createElement("div");
                const heading = document.createElement("h3");
                heading.className = "design-palette__heading";
                heading.textContent = ["Primær", "Sekundær", "Tertiær"][index];
                const row = document.createElement("div");
                row.className = "design-palette__row";
                row.setAttribute("aria-label", heading.textContent);
                group.shades.forEach(({ step, hex }) => {
                    lines.push(`  --color-${group.name}-${step}: ${hex};`);
                    const button = document.createElement("button");
                    button.type = "button";
                    button.className = "design-palette__swatch";
                    button.style.backgroundColor = hex;
                    button.style.color = contrastRatio(hex, "#000000") >= contrastRatio(hex, "#FFFFFF") ? "#000000" : "#FFFFFF";
                    button.setAttribute("aria-label", `Kopier ${heading.textContent.toLowerCase()} ${step}: ${hex}`);
                    const label = document.createElement("strong");
                    label.textContent = step;
                    const value = document.createElement("span");
                    value.textContent = hex;
                    button.append(label, value);
                    button.addEventListener("click", async () => {
                        const copied = await copyTextToClipboard(hex);
                        paletteCard.querySelector(".design-tool__status").textContent = copied
                            ? `Kopierte ${hex}.`
                            : `Kunne ikke kopiere ${hex}.`;
                    });
                    row.append(button);
                });
                container.append(heading, row);
                paletteSwatches.append(container);
            });
            setOutput("designPaletteCss", `:root {\n${lines.join("\n")}\n}`);
        };
        const paletteColors = setupColors(paletteCard, renderPalette);
        paletteMode.addEventListener("change", renderPalette);
        renderPalette();

        const contrastCard = byId("designContrastCard");
        const renderContrast = () => {
            const [text, background] = contrastColors();
            const valid = text && background;
            byId("designContrastError").textContent = valid ? "" : "Begge fargene må være gyldige HEX-farger.";
            byId("designContrastResults").hidden = !valid;
            if (!valid) return;
            const ratio = contrastRatio(text, background);
            const preview = byId("designContrastPreview");
            preview.style.color = text;
            preview.style.backgroundColor = background;
            byId("designContrastRatio").textContent = `${ratio.toFixed(2)} : 1`;
            const checks = [
                ["Vanlig tekst – AA (4,5 : 1)", 4.5],
                ["Stor tekst – AA / grafikk (3 : 1)", 3],
                ["Vanlig tekst – AAA (7 : 1)", 7],
            ];
            byId("designContrastChecks").replaceChildren(...checks.map(([label, threshold]) => {
                const item = document.createElement("li");
                const passed = ratio >= threshold;
                item.textContent = `${label}: ${passed ? "Bestått" : "Ikke bestått"}`;
                item.className = passed ? "is-pass" : "is-fail";
                return item;
            }));
        };
        const contrastColors = setupColors(contrastCard, renderContrast);
        renderContrast();

        const gradientCard = byId("designGradientCard");
        const gradientType = byId("designGradientType");
        const gradientAngle = byId("designGradientAngle");
        const renderGradient = () => {
            const [start, end] = gradientColors();
            gradientAngle.disabled = gradientType.value === "radial";
            const valid = start && end && (gradientAngle.disabled || gradientAngle.validity.valid && gradientAngle.value !== "");
            byId("designGradientError").textContent = valid ? "" : "Bruk gyldige HEX-farger og en vinkel mellom 0 og 360.";
            byId("designGradientPreview").style.background = valid ? gradientValue(gradientType.value, gradientAngle.value, start, end) : "";
            setOutput("designGradientCss", valid ? `background: ${gradientValue(gradientType.value, gradientAngle.value, start, end)};` : "");
        };
        const gradientColors = setupColors(gradientCard, renderGradient);
        gradientType.addEventListener("change", renderGradient);
        gradientAngle.addEventListener("input", renderGradient);
        renderGradient();

        const shadowCard = byId("designShadowCard");
        const shadowInputs = ["designShadowX", "designShadowY", "designShadowBlur", "designShadowSpread", "designShadowOpacity"].map(byId);
        const shadowInset = byId("designShadowInset");
        const renderShadow = () => {
            const [hex] = shadowColors();
            const valid = hex && shadowInputs.every((input) => input.value !== "" && input.validity.valid);
            byId("designShadowError").textContent = valid ? "" : "Bruk en gyldig HEX-farge og verdier innenfor feltenes grenser.";
            const shadow = valid ? shadowValue(hex, ...shadowInputs.map((input) => input.valueAsNumber), shadowInset.checked) : "";
            byId("designShadowSample").style.boxShadow = shadow;
            setOutput("designShadowCss", shadow ? `box-shadow: ${shadow};` : "");
        };
        const shadowColors = setupColors(shadowCard, renderShadow);
        [...shadowInputs, shadowInset].forEach((input) => input.addEventListener("input", renderShadow));
        renderShadow();
    };

    return { init, normalizeHex, makePalette, contrastRatio, gradientValue, shadowValue };
})();

if (typeof module !== "undefined" && module.exports) module.exports = DesignTools;
