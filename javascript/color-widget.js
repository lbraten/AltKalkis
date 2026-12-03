(() => {
  const $ = (id) => document.getElementById(id);

  const hexInput = $("hexInput");
  const colorPicker = $("colorPicker");
  const schemeMode = $("schemeMode");
  const fetchBtn = $("hexFetchBtn");
  const statusEl = $("hexStatus");
  const infoEl = $("hexInfo");
  const paletteEl = $("palette");
  const rgbResultEl = $("hexRgbResult");
  const rgbCopyBtn = $("hexRgbCopyBtn");

  function setStatus(msg) {
    statusEl.textContent = msg;
  }

  function normalizeHex(raw) {
    if (!raw) return null;
    let h = String(raw).trim().replace(/^#/, "");

    //tillat 3-tegns hex (#abc -> aabbcc)
    if (/^[0-9a-fA-F]{3}$/.test(h)) {
      h = h.split("").map((c) => c + c).join("");
    }

    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return h.toUpperCase();
  }

  function updateRgbResult(rawHex) {
    const hex6 = normalizeHex(rawHex);
    if (!hex6) {
      rgbResultEl.textContent = "Ugyldig HEX";
      rgbResultEl.dataset.rgb = "";
      rgbCopyBtn.disabled = true;
      return;
    }

    const red = parseInt(hex6.slice(0, 2), 16);
    const green = parseInt(hex6.slice(2, 4), 16);
    const blue = parseInt(hex6.slice(4, 6), 16);
    const rgb = `rgb(${red}, ${green}, ${blue})`;
    rgbResultEl.textContent = rgb;
    rgbResultEl.dataset.rgb = rgb;
    rgbCopyBtn.disabled = false;
  }

  async function fetchColorInfo(hex6) {
    ///id endpoint: get color get /id{?hex,...} [1](https://www.thecolorapi.com/docs)
    const url = `https://www.thecolorapi.com/id?hex=${hex6}&format=json`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`ID HTTP ${res.status}`);
    return res.json();
  }

  async function fetchScheme(hex6, mode, count = 5) {
    ///scheme endpoint: get scheme get /scheme{?hex,...,mode,count} [1](https://www.thecolorapi.com/docs)
    const url = `https://www.thecolorapi.com/scheme?hex=${hex6}&mode=${encodeURIComponent(mode)}&count=${count}&format=json`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`SCHEME HTTP ${res.status}`);
    return res.json();
  }

  function renderInfo(data) {
    //responsen inneholder bl.a. name.value, rgb.value, hsl.value, cmyk.value, contrast.value [1](https://www.thecolorapi.com/docs)
    const name = data?.name?.value ?? "Ukjent";
    const hex = data?.hex?.value ?? "#??????";
    const rgb = data?.rgb?.value ?? "-";
    const hsl = data?.hsl?.value ?? "-";
    const cmyk = data?.cmyk?.value ?? "-";
    const contrast = data?.contrast?.value ?? "#000000";

    infoEl.innerHTML = `
      <div class="label">Navn</div><div>${name}</div>
      <div class="label">HEX</div><div>${hex}</div>
      <div class="label">RGB</div><div>${rgb}</div>
      <div class="label">HSL</div><div>${hsl}</div>
      <div class="label">CMYK</div><div>${cmyk}</div>
      <div class="label">Kontrast</div><div>${contrast}</div>
    `;
    infoEl.hidden = false;
  }

  function renderPalette(colors) {
    paletteEl.innerHTML = "";

    for (const c of colors) {
      const hex = c?.hex?.value ?? "#000000";
      const name = c?.name?.value ?? "";
      const textColor = c?.contrast?.value ?? "#000000"; //best-contrast i respons [1](https://www.thecolorapi.com/docs)

      const sw = document.createElement("div");
      sw.className = "swatch";
      sw.style.background = hex;
      sw.style.color = textColor;

      sw.innerHTML = `
        <div class="name">${name}</div>
        <div class="hex">${hex}</div>
      `;

      sw.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(hex);
          setStatus(`Kopierte ${hex} ✅`);
        } catch {
          //fallback hvis clipboard ikke er tilgjengelig
          const tmp = document.createElement("textarea");
          tmp.value = hex;
          document.body.appendChild(tmp);
          tmp.select();
          document.execCommand("copy");
          tmp.remove();
          setStatus(`Kopierte ${hex} ✅`);
        }
      });

      paletteEl.appendChild(sw);
    }
  }

  async function loadFromHex(rawHex) {
    const hex6 = normalizeHex(rawHex);
    if (!hex6) {
      setStatus("Ugyldig hex. Bruk f.eks. #BA91FF eller BA91FF.");
      return;
    }

    setStatus("Henter data…");
    infoEl.hidden = true;

    //synk fargepicker + input
    const hexWithHash = `#${hex6}`;
    colorPicker.value = hexWithHash;
    hexInput.value = hexWithHash;
    updateRgbResult(hexWithHash);

    try {
      const [info, scheme] = await Promise.all([
        fetchColorInfo(hex6),
        fetchScheme(hex6, schemeMode.value, 5),
      ]);

      renderInfo(info);
      renderPalette(scheme?.colors ?? []);
      setStatus("Ferdig.");
    } catch (err) {
      console.error(err);
      setStatus("Feil ved henting (nettverk/API). Sjekk Console.");
    }
  }

  function wireUp() {
    //default
    if (!hexInput.value) hexInput.value = "#BA91FF";
    updateRgbResult(hexInput.value);

    hexInput.addEventListener("input", () => updateRgbResult(hexInput.value));

    fetchBtn.addEventListener("click", () => loadFromHex(hexInput.value));

    rgbCopyBtn.addEventListener("click", async () => {
      const rgb = rgbResultEl.dataset.rgb;
      if (!rgb) return;

      try {
        await navigator.clipboard.writeText(rgb);
      } catch {
        const tmp = document.createElement("textarea");
        tmp.value = rgb;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
      }
      setStatus(`Kopierte ${rgb}`);
    });

    //enter i input
    hexInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") loadFromHex(hexInput.value);
    });

    //når du velger i color picker
    colorPicker.addEventListener("input", () => loadFromHex(colorPicker.value));

    //når du bytter mode
    schemeMode.addEventListener("change", () => loadFromHex(hexInput.value));

    //første load
    loadFromHex(hexInput.value);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireUp);
  } else {
    wireUp();
  }
})();
``
