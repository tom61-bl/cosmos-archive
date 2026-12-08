// ============================================================================
// Deep Framing & Ultra-HD Export Module (Single Source of Truth for Frame
// Palettes + 600 DPI Print Photo + 600 DPI Placard + 9:19.5 Lockscreen Wallpaper)
// ============================================================================

import {
  extractFilename,
  buildDamRawUrl,
  buildDamDynamicUrl,
  getImageCandidates,
  buildCuratorialNotes,
} from "./cosmos.js";

// Single Source of Truth for the 6 distinct frame palettes
export const FRAME_PALETTES = {
  bauhaus: { bg: "#f9f8f5", ink: "#171716", sub: "#5a5853", meta: "#7a7770" },
  blush: {
    stops: ["#ecc0cc", "#e1a8b8", "#d392a5"],
    well: "#231117",
    title: "#3b1924",
    date: "#6e3d4d",
    ded: "#542a38",
    rule: "rgba(76,32,48,0.20)",
    foot: "#6b3c4b",
    edition: "BLUSH COTTON EDITION",
  },
  polaroid: {
    stops: ["#c6dcf2", "#d2c6ec", "#bde0de"],
    well: "#14161e",
    title: "#1f2438",
    date: "#5d6480",
    ded: "#3a4058",
    rule: "rgba(38,41,58,0.16)",
    foot: "#626882",
    edition: "TWILIGHT OPAL EDITION",
  },
  white: { mat: "#fbfaf7", bevel: "#e1dfd8", title: "#1b1b19", meta: "#827f77" },
  slate: { mat: "#d7d9dc", bevel: "#a7aaaf", title: "#1e2024", meta: "#53565c" },
  observatory: { bg: "#111214", ink: "#f2f0eb", label: "#77746d", sub: "#9d9a92" },
};

export function tokenizeMixedText(text) {
  return (
    String(text || "").match(
      /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|[^\s\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+|\s+/g
    ) || []
  );
}

export function wrapCanvasText(ctx, text, x, y, maxW, lineH, maxLines = 99) {
  const tokens = tokenizeMixedText(text);
  let line = "";
  let curY = y;
  let linesDrawn = 0;

  for (const tok of tokens) {
    if (!line && /^\s+$/.test(tok)) continue;
    const test = line + tok;
    if (ctx.measureText(test).width > maxW && line) {
      linesDrawn++;
      if (linesDrawn >= maxLines) {
        ctx.fillText(line.trimEnd() + "…", x, curY);
        return curY + lineH;
      }
      ctx.fillText(line.trimEnd(), x, curY);
      curY += lineH;
      line = /^\s+$/.test(tok) ? "" : tok;
    } else {
      line = test;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trimEnd(), x, curY);
    curY += lineH;
  }
  return curY;
}

function drawPaperGrain(ctx, W, H, isDark = false) {
  ctx.save();
  ctx.fillStyle = isDark ? "rgba(255,255,255,0.022)" : "rgba(24,22,18,0.022)";
  let seed = 1337;
  const count = Math.floor((W * H) / 420);
  for (let i = 0; i < count; i++) {
    seed = (seed * 16807) % 2147483647;
    const rx = seed % W;
    seed = (seed * 16807) % 2147483647;
    const ry = seed % H;
    ctx.fillRect(rx, ry, 2, 2);
  }
  ctx.restore();
}

function drawCoverImage(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("星图加载失败，请稍后重试"));
    img.src = src;
  });
}

async function loadUltraImage(item, targetW = 3600) {
  const hdFn = extractFilename(item.hdImageUrl || item.rawImageUrl);
  const stdFn = extractFilename(item.rawImageUrl);
  const candidates = [
    buildDamRawUrl(item.year, item.month, hdFn),
    buildDamDynamicUrl(item.year, item.month, hdFn, targetW),
    buildDamRawUrl(item.year, item.month, stdFn),
    ...getImageCandidates(item, 2000),
  ].filter(Boolean);

  for (const url of candidates) {
    try {
      return await loadImageElement(url);
    } catch (_) {}
  }
  throw new Error("星图加载失败，请稍后重试");
}

function downloadCanvas(canvas, filename) {
  const a = document.createElement("a");
  a.download = filename;
  a.href = canvas.toDataURL("image/png");
  a.click();
}

function setupScaledCanvas(canvas, W, H, scale = 2) {
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

// 1. 600 DPI 2x Ultra-HD Framed Photo Export
export async function exportStyledPhoto(canvas, item, state, lunar) {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const img = await loadUltraImage(item, 3600);
  const dateDot = item.date.replace(/-/g, ".");
  const ded = state.dedication;

  if (state.style === "polaroid" || state.style === "blush") {
    const W = 1200, H = 1520;
    const ctx = setupScaledCanvas(canvas, W, H, 2);
    const pal = FRAME_PALETTES[state.style];

    const pGrad = ctx.createLinearGradient(0, 0, W, H);
    pGrad.addColorStop(0, pal.stops[0]);
    pGrad.addColorStop(0.5, pal.stops[1]);
    pGrad.addColorStop(1, pal.stops[2]);
    ctx.fillStyle = pGrad;
    ctx.fillRect(0, 0, W, H);
    drawPaperGrain(ctx, W, H, false);

    const px = 76, py = 76, pw = W - 152, ph = 980;
    ctx.fillStyle = pal.well;
    ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
    drawCoverImage(ctx, img, px, py, pw, ph);

    ctx.fillStyle = pal.title;
    ctx.font = "500 44px 'Newsreader', 'Noto Serif SC', Georgia, serif";
    ctx.fillText(item.title, px, 1166, pw - 210);

    ctx.textAlign = "right";
    ctx.fillStyle = pal.date;
    ctx.font = "24px 'IBM Plex Mono', monospace";
    ctx.fillText(dateDot, W - px, 1164);
    ctx.textAlign = "left";

    ctx.fillStyle = pal.ded;
    ctx.font = "30px 'Newsreader', 'Noto Serif SC', serif";
    wrapCanvasText(ctx, ded, px, 1228, pw, 44, 2);

    ctx.fillStyle = pal.rule;
    ctx.fillRect(px, 1345, pw, 2);

    ctx.fillStyle = pal.foot;
    ctx.font = "21px 'IBM Plex Mono', monospace";
    ctx.fillText(`NASA · ${item.archiveId}`, px, 1400);
    ctx.textAlign = "right";
    ctx.fillText(state.to ? `FOR ${state.to.toUpperCase()}` : pal.edition, W - px, 1400);
    ctx.textAlign = "left";
  } else if (state.style === "white" || state.style === "slate") {
    const W = 1800, H = 1220;
    const ctx = setupScaledCanvas(canvas, W, H, 2);
    const pal = FRAME_PALETTES[state.style];

    ctx.fillStyle = pal.mat;
    ctx.fillRect(0, 0, W, H);
    drawPaperGrain(ctx, W, H, false);

    const padX = 110, padTop = 96, iw = W - padX * 2, ih = 860;
    ctx.fillStyle = pal.bevel;
    ctx.fillRect(padX - 10, padTop - 10, iw + 20, ih + 20);
    drawCoverImage(ctx, img, padX, padTop, iw, ih);

    const by = padTop + ih + 78;
    ctx.fillStyle = pal.title;
    ctx.font = "500 34px 'Newsreader', 'Noto Serif SC', Georgia, serif";
    ctx.fillText(item.title, padX, by, 1080);

    ctx.textAlign = "right";
    ctx.fillStyle = pal.meta;
    ctx.font = "21px 'IBM Plex Mono', monospace";
    ctx.fillText(`${item.archiveId}  ·  ${dateDot}`, W - padX, by);
    ctx.textAlign = "left";
  } else if (state.style === "observatory") {
    const W = 1800, H = 1260;
    const ctx = setupScaledCanvas(canvas, W, H, 2);
    const pal = FRAME_PALETTES.observatory;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    drawPaperGrain(ctx, W, H, true);

    const pad = 74;
    ctx.strokeStyle = "rgba(242,240,235,0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    ctx.fillStyle = pal.sub;
    ctx.font = "20px 'IBM Plex Mono', monospace";
    ctx.fillText(`NASA / GSFC · ARCHIVAL PLATE ${item.archiveId}`, pad, 86);
    ctx.textAlign = "right";
    ctx.fillText(dateDot, W - pad, 86);
    ctx.textAlign = "left";

    const ix = pad, iy = 112, iw = W - pad * 2, ih = 910;
    drawCoverImage(ctx, img, ix, iy, iw, ih);

    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 2;
    const tk = 24;
    [[ix + 16, iy + 16, 1, 1], [ix + iw - 16, iy + 16, -1, 1], [ix + 16, iy + ih - 16, 1, -1], [ix + iw - 16, iy + ih - 16, -1, -1]]
      .forEach(([tx, ty, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(tx, ty + dy * tk);
        ctx.lineTo(tx, ty);
        ctx.lineTo(tx + dx * tk, ty);
        ctx.stroke();
      });

    const ty = iy + ih + 52;
    ctx.fillStyle = pal.label;
    ctx.font = "17px 'IBM Plex Mono', monospace";
    ctx.fillText("SUBJECT", pad, ty);
    ctx.fillText("LUNAR PHASE", pad + 680, ty);
    ctx.textAlign = "right";
    ctx.fillText("CREDIT", W - pad, ty);
    ctx.textAlign = "left";

    ctx.fillStyle = pal.ink;
    ctx.font = "500 25px 'Inter', 'Noto Sans SC', sans-serif";
    ctx.fillText(item.title, pad, ty + 38, 640);
    ctx.fillText(lunar ? `${lunar.nameCn} (${lunar.illumination}%)` : "—", pad + 680, ty + 38, 420);
    ctx.textAlign = "right";
    ctx.fillText(item.credit, W - pad, ty + 38, 520);
    ctx.textAlign = "left";
  } else {
    const W = 1800, H = 1220;
    const ctx = setupScaledCanvas(canvas, W, H, 2);
    const pal = FRAME_PALETTES.bauhaus;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    drawPaperGrain(ctx, W, H, false);

    const pad = 64, imgH = 930, iw = W - pad * 2;
    drawCoverImage(ctx, img, pad, pad, iw, imgH);

    ctx.fillStyle = "#b5b2aa";
    [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    const by = pad + imgH + 56;
    ctx.fillStyle = pal.ink;
    ctx.font = "600 34px 'Inter', 'Noto Sans SC', sans-serif";
    ctx.fillText(item.title, pad, by, 1220);

    ctx.fillStyle = pal.sub;
    ctx.font = "21px 'IBM Plex Mono', monospace";
    ctx.fillText(`${item.archiveId}  ·  ${item.displayDateEn}  ·  ${item.credit}`, pad, by + 44, 1240);

    ctx.textAlign = "right";
    ctx.fillStyle = pal.ink;
    ctx.font = "600 26px 'Inter', sans-serif";
    ctx.fillText("NASA · APOD", W - pad, by);
    ctx.fillStyle = pal.meta;
    ctx.font = "21px 'IBM Plex Mono', monospace";
    ctx.fillText(dateDot, W - pad, by + 44);
    ctx.textAlign = "left";
  }

  downloadCanvas(canvas, `CosmosArchive_${item.date}_${state.style}_UHD_600DPI.png`);
  return { width: canvas.width, height: canvas.height };
}

// 2. 600 DPI 2x Ultra-HD Museum Exhibition Placard Export
export async function exportPlacard(canvas, item, state, lunar) {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const W = 1063, H = 1417;
  const ctx = setupScaledCanvas(canvas, W, H, 2);

  ctx.fillStyle = "#f8f6f1";
  ctx.fillRect(0, 0, W, H);
  drawPaperGrain(ctx, W, H, false);
  ctx.strokeStyle = "rgba(24,24,23,0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, W - 60, H - 60);

  const m = 72;
  let y = 104;

  ctx.fillStyle = "#4c4a45";
  ctx.font = "20px 'IBM Plex Mono', monospace";
  ctx.fillText("NASA  ·  ASTRONOMY PICTURE OF THE DAY", m, y);
  ctx.textAlign = "right";
  ctx.fillText(item.archiveId, W - m, y);
  ctx.textAlign = "left";

  y += 28;
  ctx.fillStyle = "#181817";
  ctx.fillRect(m, y, W - m * 2, 3);
  y += 62;

  ctx.fillStyle = "#181817";
  ctx.font = "500 38px 'Newsreader', 'Noto Serif SC', Georgia, serif";
  y = wrapCanvasText(ctx, state.dedication, m, y, W - m * 2, 54, 2);
  y += 6;

  ctx.fillStyle = "#6b6860";
  ctx.font = "19px 'IBM Plex Mono', monospace";
  const yStr = state.query.year ? `${state.query.year}.` : "";
  const mdStr = `${String(state.query.month).padStart(2, "0")}.${String(state.query.day).padStart(2, "0")}`;
  const subtag = state.to ? `FOR ${state.to} · ${yStr}${mdStr}` : `THE UNIVERSE ON ${yStr}${mdStr}`;
  ctx.fillText(subtag, m, y, W - m * 2);
  y += 34;

  ctx.fillStyle = "rgba(24,24,23,0.16)";
  ctx.fillRect(m, y, W - m * 2, 2);
  y += 66;

  ctx.fillStyle = "#141413";
  ctx.font = "600 48px 'Newsreader', 'Noto Serif SC', Georgia, serif";
  y = wrapCanvasText(ctx, item.title, m, y, W - m * 2, 58, 2);
  y += 18;

  const meta = [
    ["DATE", `${item.displayDateEn}  /  ${item.displayDateCn}`],
    ["CREDIT", item.credit],
    ["ARCHIVE", `${item.archiveId}  ·  Official NASA APOD`],
    ["LUNAR", lunar ? `${lunar.nameCn} · ${lunar.nameEn} (${lunar.illumination}%)` : "—"],
  ];
  meta.forEach(([k, v]) => {
    ctx.fillStyle = "#78746c";
    ctx.font = "18px 'IBM Plex Mono', monospace";
    ctx.fillText(k, m, y);
    ctx.fillStyle = "#1f1e1c";
    ctx.font = "22px 'Inter', 'Noto Sans SC', sans-serif";
    ctx.fillText(v, m + 160, y, W - m * 2 - 160);
    y += 42;
  });

  y += 14;
  ctx.fillStyle = "rgba(24,24,23,0.16)";
  ctx.fillRect(m, y, W - m * 2, 2);
  y += 46;

  const anchorDateStr = state.query.year
    ? `${state.query.year}-${String(state.query.month).padStart(2, "0")}-${String(state.query.day).padStart(2, "0")}`
    : item.date;
  const elapsedDays = Math.max(0, Math.floor((Date.now() - new Date(anchorDateStr).getTime()) / 86400000));
  const notes = buildCuratorialNotes(item, state.query, lunar, elapsedDays);

  for (const [label, body] of [["画面所见", notes.what], ["特殊意义", notes.meaning], ["写给这一天", notes.elevation]]) {
    if (y > H - 180) break;
    ctx.fillStyle = "#78746c";
    ctx.font = "17px 'IBM Plex Mono', 'Noto Sans SC', monospace";
    ctx.fillText(label, m, y);
    y += 30;
    ctx.fillStyle = label === "写给这一天" ? "#181715" : "#34322e";
    ctx.font = label === "写给这一天"
      ? "500 24px 'Newsreader', 'Noto Serif SC', serif"
      : "22px 'Inter', 'Noto Sans SC', sans-serif";
    y = wrapCanvasText(ctx, body, m, y, W - m * 2, 34, 3);
    y += 18;
  }

  const fy = H - 78;
  ctx.fillStyle = "rgba(24,24,23,0.16)";
  ctx.fillRect(m, fy - 34, W - m * 2, 2);
  ctx.fillStyle = "#4c4a45";
  ctx.font = "20px 'IBM Plex Mono', 'Noto Sans SC', monospace";
  ctx.fillText(state.from ? `CURATED BY ${state.from}` : "PRIVATE EXHIBITION", m, fy, W - m * 2 - 180);
  ctx.textAlign = "right";
  ctx.fillStyle = "#6b6860";
  ctx.fillText("EDITION 1 / 1", W - m, fy);
  ctx.textAlign = "left";

  downloadCanvas(canvas, `CosmosArchive_${item.date}_Placard_600DPI.png`);
  return { width: canvas.width, height: canvas.height };
}

// 3. 9:19.5 Ultra-HD Mobile Lockscreen Wallpaper (1290 x 2796 px, Clock-Safe Layout!)
export async function exportPhoneWallpaper(canvas, item, state, lunar) {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const img = await loadUltraImage(item, 2400);

  const W = 1290, H = 2796;
  const ctx = setupScaledCanvas(canvas, W, H, 1);

  // Deep Cosmos Night Sky Gradient (leaves top y=0..640 serene for iOS/Android lockscreen clock!)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#060810");
  bg.addColorStop(0.45, "#0b101d");
  bg.addColorStop(1, "#070911");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Crisp deterministic micro-starfield
  let seed = 90210;
  for (let i = 0; i < 220; i++) {
    seed = (seed * 16807) % 2147483647;
    const sx = seed % W;
    seed = (seed * 16807) % 2147483647;
    const sy = seed % H;
    const alpha = 0.22 + ((seed % 65) / 100);
    const radius = (seed % 3 === 0) ? 1.8 : 1.1;
    ctx.fillStyle = `rgba(245, 248, 255, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Framed star card positioned below lockscreen clock zone (y = 700..1920)
  const cardX = 96, cardY = 700, cardW = W - 192, cardH = 1280;
  let cardBg = "#f6f4ee", inkMain = "#1b1a18", inkSub = "#6b675f", wellBg = "#0c0d10";
  if (state.style === "blush") {
    cardBg = "#e5b2c0"; inkMain = "#3b1924"; inkSub = "#6b3c4b";
  } else if (state.style === "polaroid") {
    cardBg = "#ccd4ee"; inkMain = "#1f2438"; inkSub = "#5d6480";
  } else if (state.style === "slate") {
    cardBg = "#d4d6da"; inkMain = "#1e2024"; inkSub = "#53565c";
  } else if (state.style === "observatory") {
    cardBg = "#13151a"; inkMain = "#f2f0eb"; inkSub = "#8e929e";
  }

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
  ctx.shadowBlur = 64;
  ctx.shadowOffsetY = 28;
  ctx.fillStyle = cardBg;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.restore();
  drawPaperGrain(ctx, W, H, state.style === "observatory");

  const pad = 54;
  const imgX = cardX + pad, imgY = cardY + pad, imgW = cardW - pad * 2, imgH = 880;
  ctx.fillStyle = wellBg;
  ctx.fillRect(imgX - 2, imgY - 2, imgW + 4, imgH + 4);
  drawCoverImage(ctx, img, imgX, imgY, imgW, imgH);

  // Typography inside card bottom margin
  const ty = imgY + imgH + 86;
  ctx.fillStyle = inkMain;
  ctx.font = "500 44px 'Newsreader', 'Noto Serif SC', Georgia, serif";
  ctx.fillText(item.title, imgX, ty, imgW - 220);

  ctx.textAlign = "right";
  ctx.fillStyle = inkSub;
  ctx.font = "24px 'IBM Plex Mono', monospace";
  ctx.fillText(item.date.replace(/-/g, "."), cardX + cardW - pad, ty - 2);
  ctx.textAlign = "left";

  ctx.fillStyle = inkMain;
  ctx.font = "31px 'Newsreader', 'Noto Serif SC', serif";
  wrapCanvasText(ctx, state.dedication, imgX, ty + 68, imgW, 46, 2);

  const footY = cardY + cardH - 46;
  ctx.fillStyle = inkSub;
  ctx.font = "21px 'IBM Plex Mono', monospace";
  const bStr = state.query.year
    ? `${state.query.year}.${String(state.query.month).padStart(2, "0")}.${String(state.query.day).padStart(2, "0")}`
    : item.date.replace(/-/g, ".");
  const lunarTxt = lunar ? ` · ${lunar.nameCn} ${lunar.illumination}%` : "";
  ctx.fillText(`NASA · ${item.archiveId}${lunarTxt}`, imgX, footY);
  ctx.textAlign = "right";
  ctx.fillText(state.to ? `FOR ${state.to} · ${bStr}` : bStr, cardX + cardW - pad, footY);
  ctx.textAlign = "left";

  // Subtle quiet cosmic inscription below the card
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(232, 236, 246, 0.46)";
  ctx.font = "21px 'IBM Plex Mono', 'Noto Sans SC', monospace";
  ctx.fillText(
    state.from ? `THE UNIVERSE ON YOUR BIRTHDAY  ·  FROM ${state.from}` : "THE UNIVERSE ON YOUR BIRTHDAY  ·  COSMOS ARCHIVE",
    W / 2,
    cardY + cardH + 116
  );
  ctx.textAlign = "left";

  downloadCanvas(canvas, `CosmosArchive_${item.date}_Lockscreen_1290x2796.png`);
  return { width: W, height: H };
}
