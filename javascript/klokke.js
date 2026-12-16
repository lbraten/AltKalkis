//dato og tid (digital)
function updateDateTime() {
  const now = new Date();
  const el = document.getElementById("currentDateTime");
  if (el) {
    const pad = (value) => String(value).padStart(2, "0");
    const oslo = NorwegianTime.parts(now);
    const dateStr = now.toLocaleDateString("nb-NO", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: NorwegianTime.timeZone,
    });
    const daysLeft = getDaysLeftInYear(now);
    if (!el.querySelector(".digital-clock__time")) {
      el.innerHTML = `
        <span class="digital-clock__time">
          <span class="digital-clock__digits" data-part="hours">
            <span class="digital-clock__digit"></span><span class="digital-clock__digit"></span>
          </span>
          <span class="digital-clock__colon">:</span>
          <span class="digital-clock__digits" data-part="minutes">
            <span class="digital-clock__digit"></span><span class="digital-clock__digit"></span>
          </span>
          <span class="digital-clock__colon">:</span>
          <span class="digital-clock__digits" data-part="seconds">
            <span class="digital-clock__digit"></span><span class="digital-clock__digit"></span>
          </span>
        </span>
        <span class="digital-clock__date"></span>
        <span class="digital-clock__meta"></span>
      `;
    }

    const digitsMap = {
      hours: pad(oslo.hour),
      minutes: pad(oslo.minute),
      seconds: pad(oslo.second),
    };
    Object.entries(digitsMap).forEach(([part, value]) => {
      const group = el.querySelector(`.digital-clock__digits[data-part="${part}"]`);
      if (!group) return;
      const digitEls = Array.from(group.querySelectorAll(".digital-clock__digit"));
      value.split("").forEach((digit, index) => {
        const digitEl = digitEls[index];
        if (!digitEl) return;
        if (digitEl.textContent !== digit) {
          digitEl.textContent = digit;
          digitEl.classList.remove("is-ticking");
          void digitEl.offsetWidth;
          digitEl.classList.add("is-ticking");
        }
      });
    });

    const dateEl = el.querySelector(".digital-clock__date");
    const metaEl = el.querySelector(".digital-clock__meta");
    if (dateEl) dateEl.textContent = `${dateStr} (uke ${getIsoWeek(now)})`;
    if (metaEl) metaEl.textContent = `${daysLeft} dager igjen av ${oslo.year} · Norsk tid`;
  }
}

function getIsoWeek(date) {
  const { year, month, day: osloDay } = NorwegianTime.parts(date);
  const tmp = new Date(Date.UTC(year, month - 1, osloDay));
  const day = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
  return weekNo;
}

function getDaysLeftInYear(date) {
  const { year, month, day } = NorwegianTime.parts(date);
  const start = Date.UTC(year, 0, 1);
  const today = Date.UTC(year, month - 1, day);
  const dayOfYear = Math.floor((today - start) / 86400000) + 1;
  const daysInYear = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1 ? 366 : 365;
  return Math.max(0, daysInYear - dayOfYear);
}

//analog klokke (canvas)
function drawAnalogClock() {
  const canvas = document.getElementById("analogClock");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const rootStyles = getComputedStyle(document.documentElement);
  const accent = `rgb(${rootStyles.getPropertyValue("--color-button-accent").trim()})`;
  const palette = document.documentElement.dataset.theme === "light"
    ? {
        rim: ["#f7f7f7", "#e0e0e0"],
        face: "#eeeeee",
        center: ["#e3e3e3", "#f7f7f7"],
        centerBorder: ["#dedede", "#fafafa"],
        hub: "#dddddd",
        hand: "#555555",
        marker: "#d0d0d0",
        quarter: "#aaaaaa",
        shadow: "rgba(0, 0, 0, 0.18)",
      }
    : {
        rim: ["#53565b", "#282a2e"],
        face: "#303237",
        center: ["#292b2f", "#404348"],
        centerBorder: ["#242629", "#484b50"],
        hub: "#55585e",
        hand: "#e5e5e5",
        marker: "#71747a",
        quarter: "#b1b2b5",
        shadow: "rgba(0, 0, 0, 0.4)",
      };

  //skarp på høy-dpi skjermer (retina)
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const size = Math.round(Math.min(rect.width, rect.height));
  if (size <= 0) return;
  const pixelSize = Math.round(size * dpr);
  if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
    canvas.width = pixelSize;
    canvas.height = pixelSize;
  }
  const scale = pixelSize / size;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const radius = size / 2;
  const unit = size / 260;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(radius, radius);

  const gradient = (top, bottom, colors) => {
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, colors[0]);
    fill.addColorStop(1, colors[1]);
    return fill;
  };
  const circle = (r, fill) => {
    ctx.beginPath();
    ctx.arc(0, 0, r * unit, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  ctx.shadowColor = palette.shadow;
  ctx.shadowBlur = 10 * unit;
  ctx.shadowOffsetY = 4 * unit;
  circle(124, gradient(-124 * unit, 124 * unit, palette.rim));
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  circle(119, palette.face);

  circle(75, gradient(-75 * unit, 75 * unit, palette.center));
  ctx.beginPath();
  ctx.arc(0, 0, 75 * unit, 0, Math.PI * 2);
  ctx.strokeStyle = gradient(-75 * unit, 75 * unit, palette.centerBorder);
  ctx.lineWidth = unit;
  ctx.stroke();
  circle(10, palette.hub);

  for (let n = 0; n < 12; n++) {
    ctx.save();
    ctx.rotate((n * Math.PI) / 6);
    ctx.beginPath();
    ctx.moveTo(0, -115 * unit);
    ctx.lineTo(0, -111 * unit);
    ctx.lineWidth = 2 * unit;
    ctx.strokeStyle = n === 0 ? accent : n % 3 === 0 ? palette.quarter : palette.marker;
    ctx.stroke();
    ctx.restore();
  }

  //tid nå
  const now = new Date();
  const oslo = NorwegianTime.parts(now);
  const hour = oslo.hour % 12;
  const minute = oslo.minute;
  const second = oslo.second;
  const ms = now.getMilliseconds();

  //vinkelberegninger
  const secondAngle = ((second + ms / 1000) * Math.PI) / 30;
  const minuteAngle = ((minute + second / 60 + ms / 60000) * Math.PI) / 30;
  const hourAngle = ((hour + minute / 60 + second / 3600) * Math.PI) / 6;

  function drawHand(angle, length, tail, width, color, counterweight = false) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, tail * unit);
    ctx.lineTo(0, -length * unit);
    ctx.lineWidth = width * unit;
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.shadowColor = palette.shadow;
    ctx.shadowBlur = 2 * unit;
    ctx.stroke();
    if (counterweight) {
      ctx.beginPath();
      ctx.arc(0, 0, 6 * unit, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.restore();
  }

  drawHand(hourAngle, 50, 15, 4, palette.hand);
  drawHand(minuteAngle, 70, 15, 4, palette.hand);
  drawHand(secondAngle, 110, 20, 2, accent, true);

  ctx.restore();
}

//smooth animasjon
let lastSecond = -1;
function tick() {
  const now = new Date();
  const sec = now.getSeconds();
  if (sec !== lastSecond) {
    updateDateTime();
    lastSecond = sec;
  }
  drawAnalogClock();
  requestAnimationFrame(tick);
}

updateDateTime();
drawAnalogClock();
requestAnimationFrame(tick);
