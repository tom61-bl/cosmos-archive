// ============================================================================
// Main Application Coordinator (Thin Glue Layer Connecting Cosmos, Stage & Frames)
// ============================================================================

import {
  DEFAULT_MSG,
  ALLOWED_STYLES,
  ALLOWED_WALLS,
  isValidGregorianDate,
  computeLunarPhase,
  getImageCandidates,
  hydrateShardRecord,
  encodeGiftToken,
  decodeGiftToken,
  buildCuratorialNotes,
} from "./cosmos.js";
import { exportStyledPhoto, exportPlacard, exportPhoneWallpaper } from "./frames.js";
import { createStageController } from "./stage.js";

const DEFAULT_THUMB_COUNT = 20;

const state = {
  mode: "curator",
  lockedGiftLink: false,
  style: "bauhaus",
  wall: "daylight",
  items: [],
  selectedIndex: 0,
  query: { year: 2005, month: 7, day: 13 },
  birthLunarPhase: null,
  to: "",
  from: "",
  dedication: DEFAULT_MSG,
  singlePhotoLoaded: false,
  showAllThumbs: false,
};

// DOM References
const inputYear = document.getElementById("inputYear");
const inputMonth = document.getElementById("inputMonth");
const inputDay = document.getElementById("inputDay");
const dateForm = document.getElementById("dateForm");
const stageLoading = document.getElementById("stageLoading");
const loadingLabel = document.getElementById("loadingLabel");
const sheetTitle = document.getElementById("sheetTitle");
const sheetCount = document.getElementById("sheetCount");
const sheetStrip = document.getElementById("sheetStrip");
const recipientInput = document.getElementById("recipientInput");
const senderInput = document.getElementById("senderInput");
const dedicationInput = document.getElementById("dedicationInput");
const toastEl = document.getElementById("toast");
const exportCanvas = document.getElementById("exportCanvas");

for (let m = 1; m <= 12; m++) {
  const opt = document.createElement("option");
  opt.value = String(m);
  opt.textContent = `${String(m).padStart(2, "0")} 月`;
  inputMonth.appendChild(opt);
}
for (let d = 1; d <= 31; d++) {
  const opt = document.createElement("option");
  opt.value = String(d);
  opt.textContent = `${String(d).padStart(2, "0")} 日`;
  inputDay.appendChild(opt);
}

let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("visible"), 2800);
}

const stage = createStageController({
  rigScene: document.getElementById("rigScene"),
  rigObject: document.getElementById("rigObject"),
  wallShadow: document.getElementById("wallShadow"),
  developStatusEl: document.getElementById("developStatus"),
  getActiveStyle: () => state.style,
});

// Zero-Lag Cached-Thumb -> Seamless 960w Retina Swap + Hover Prefetch
const prefetchedUrls = new Set();
function prefetchStageImage(item) {
  if (!item) return;
  const primary = getImageCandidates(item, 960)[0];
  if (!primary || prefetchedUrls.has(primary)) return;
  prefetchedUrls.add(primary);
  const pre = new Image();
  pre.decoding = "async";
  pre.src = primary;
}

let activeLoadSeq = 0;
function bindStageImageFast(imgEl, item) {
  if (!imgEl || !item) return;
  const seq = ++activeLoadSeq;
  const hdCandidates = getImageCandidates(item, 960);
  const thumbCandidates = getImageCandidates(item, 240);
  imgEl.alt = item.title || "NASA APOD";
  imgEl.setAttribute("fetchpriority", "high");

  if (hdCandidates[0] && imgEl.src === hdCandidates[0]) return;
  if (hdCandidates[0] && prefetchedUrls.has(hdCandidates[0])) {
    imgEl.src = hdCandidates[0];
    return;
  }

  if (thumbCandidates[0]) {
    imgEl.src = thumbCandidates[0];
  }

  let idx = 0;
  function tryNext() {
    if (seq !== activeLoadSeq || idx >= hdCandidates.length) return;
    const url = hdCandidates[idx++];
    const loader = new Image();
    loader.decoding = "async";
    loader.onload = () => {
      if (seq !== activeLoadSeq) return;
      prefetchedUrls.add(url);
      imgEl.src = url;
    };
    loader.onerror = tryNext;
    loader.src = url;
  }
  tryNext();
}

function bindThumbImage(imgEl, candidates, altText) {
  imgEl.alt = altText || "NASA APOD";
  if (!candidates || !candidates.length) return;
  let idx = 0;
  imgEl.onerror = () => {
    idx++;
    if (idx < candidates.length) {
      imgEl.src = candidates[idx];
    } else {
      imgEl.onerror = null;
      const card = imgEl.closest(".thumb-item");
      if (card && !card.classList.contains("selected")) card.style.display = "none";
    }
  };
  if (imgEl.src !== candidates[0]) imgEl.src = candidates[0];
}

function getActiveLunarPhase(item) {
  return state.birthLunarPhase || (item ? item.lunarPhase : null);
}

function buildShareUrl(giftMode = true) {
  const url = new URL(window.location.href);
  const item = state.items[state.selectedIndex];
  if (giftMode) {
    url.search = `?g=${encodeGiftToken({
      y: state.query.year || null,
      m: state.query.month,
      d: state.query.day,
      p: item && item.date ? item.date : null,
      s: state.style,
      w: state.wall,
      to: state.to || "",
      from: state.from || "",
      msg: state.dedication || DEFAULT_MSG,
    })}`;
    return url.toString();
  }

  const params = new URLSearchParams();
  if (state.query.year) params.set("y", String(state.query.year));
  params.set("m", String(state.query.month));
  params.set("d", String(state.query.day));
  if (item && item.date) params.set("p", item.date);
  if (state.style !== "bauhaus") params.set("s", state.style);
  if (state.wall !== "daylight") params.set("w", state.wall);
  if (state.to) params.set("to", state.to);
  if (state.from) params.set("from", state.from);
  if (state.dedication && state.dedication !== DEFAULT_MSG) params.set("msg", state.dedication);
  url.search = params.toString();
  return url.toString();
}

function syncUrl() {
  if (state.mode === "gift") return;
  try { window.history.replaceState(null, "", buildShareUrl(false)); } catch (_) {}
}

function setWall(wall) {
  state.wall = ALLOWED_WALLS.includes(wall) ? wall : "daylight";
  document.documentElement.setAttribute("data-wall", state.wall);
  document.querySelectorAll(".wall-btn").forEach((b) => {
    const isActive = b.dataset.wall === state.wall;
    b.classList.toggle("active", isActive);
    b.setAttribute("aria-pressed", String(isActive));
  });
}

function setStyle(style) {
  state.style = ALLOWED_STYLES.includes(style) ? style : "bauhaus";
  let activeDesc = "";
  document.querySelectorAll(".style-row").forEach((r) => {
    const isActive = r.dataset.style === state.style;
    r.classList.toggle("active", isActive);
    r.setAttribute("aria-pressed", String(isActive));
    if (isActive) {
      const descEl = r.querySelector(".style-row-desc");
      if (descEl) activeDesc = descEl.textContent;
    }
  });
  const descOut = document.getElementById("styleActiveDesc");
  if (descOut && activeDesc) descOut.textContent = activeDesc;
  document.querySelectorAll(".frame-shell").forEach((f) => {
    f.classList.toggle("active", f.id === `frame-${state.style}`);
  });
  const item = state.items[state.selectedIndex];
  if (item) {
    const activeImg = document.querySelector(`#frame-${state.style} .live-apod-img`);
    if (activeImg) bindStageImageFast(activeImg, item);
  }
}

function updateGiftChrome() {
  const yStr = state.query.year ? `${state.query.year} 年 ` : "";
  const dateCn = `${yStr}${state.query.month} 月 ${state.query.day} 日`;
  const veilTitle = state.to ? `致 ${state.to}` : "送给你的那一晚星空";
  const barTitle = state.to ? `致 ${state.to} · ${dateCn}的宇宙` : `${dateCn}的生日宇宙`;
  const item = state.items[state.selectedIndex];

  document.getElementById("giftVeilTitle").textContent = veilTitle;
  document.getElementById("giftVeilMeta").textContent = `${dateCn} · 一张尚未显影的宇宙底片`;
  document.getElementById("giftVeilFrom").textContent = state.from ? `—— ${state.from} 赠` : "";
  document.getElementById("giftVeilCode").textContent = item ? `FRAME ${item.archiveId}` : "FRAME 01A";
  document.getElementById("giftBarTitle").textContent = barTitle;

  document.title = state.to
    ? `致 ${state.to} — ${dateCn}的宇宙`
    : "生日宇宙特展 · Cosmos Archive";
}

function enterGiftMode(sealed = true) {
  state.mode = "gift";
  document.documentElement.setAttribute("data-mode", "gift");
  document.documentElement.classList.remove("is-revealing");
  if (sealed) {
    document.documentElement.setAttribute("data-sealed", "true");
    const veil = document.getElementById("giftVeil");
    veil.classList.remove("unsealing");
    veil.setAttribute("aria-hidden", "false");
    stage.setAllLatent(true);
  } else {
    document.documentElement.removeAttribute("data-sealed");
  }
  updateGiftChrome();
}

function exitGiftMode() {
  state.mode = "curator";
  document.documentElement.removeAttribute("data-mode");
  document.documentElement.removeAttribute("data-sealed");
  document.documentElement.classList.remove("is-revealing");
  stage.setAllLatent(false);
  syncUrl();
  if (state.singlePhotoLoaded) {
    const currentPhoto = state.items[state.selectedIndex]?.date || null;
    state.singlePhotoLoaded = false;
    loadDateArchive(state.query.year, state.query.month, state.query.day, currentPhoto, false);
  }
}

function renderLunarSvg(phase) {
  const svg = document.getElementById("lunarSvg");
  if (!phase) { svg.innerHTML = ""; return; }
  const f = phase.fraction, r = 15, cx = 18, cy = 18;
  const waxing = f <= 0.5;
  const k = Math.cos(2 * Math.PI * f);
  const rx = Math.abs(k) * r;
  const sweepOuter = waxing ? 1 : 0;
  const sweepInner = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);

  let litPath = "";
  if (phase.illumination >= 98) {
    litPath = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e8dfc8" />`;
  } else if (phase.illumination > 2) {
    litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 ${sweepOuter} ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z" fill="#e8dfc8" />`;
  }
  svg.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#222326" stroke="rgba(24,24,23,0.28)" stroke-width="1" />${litPath}`;
}

function syncPersonalCopy() {
  const ded = state.dedication || DEFAULT_MSG;
  document.querySelectorAll(".live-dedication").forEach((el) => { el.textContent = ded; });

  const yStr = state.query.year ? `${state.query.year}.` : "";
  const mdStr = `${String(state.query.month).padStart(2, "0")}.${String(state.query.day).padStart(2, "0")}`;
  document.getElementById("placardSubtag").textContent = state.to
    ? `FOR ${state.to} · ${yStr}${mdStr}`
    : `THE UNIVERSE ON ${yStr}${mdStr}`;

  document.getElementById("placardFooterLeft").textContent = state.from
    ? `CURATED BY ${state.from}`
    : "PRIVATE EXHIBITION";
  document.getElementById("placardFooterRight").textContent = "ED. 1 / 1";
  updateGiftChrome();
}

function applySelectedItem(item, animate = true) {
  if (!item) return;
  const dateDot = item.date.replace(/-/g, ".");
  const activeImg = document.querySelector(`#frame-${state.style} .live-apod-img`);
  if (activeImg) bindStageImageFast(activeImg, item);
  if (animate) stage.triggerDevelop();

  document.querySelectorAll(".live-title").forEach((el) => { el.textContent = item.title; });
  document.querySelectorAll(".live-credit").forEach((el) => { el.textContent = item.credit; });
  document.querySelectorAll(".live-date-dot").forEach((el) => { el.textContent = dateDot; });
  document.querySelectorAll(".live-archive-id").forEach((el) => { el.textContent = item.archiveId; });
  document.querySelectorAll(".live-sub").forEach((el) => {
    el.textContent = `${item.archiveId} · ${item.displayDateEn} · ${item.credit}`;
  });

  const lunar = getActiveLunarPhase(item);
  const lunarShort = lunar ? `${lunar.nameCn} (${lunar.illumination}%)` : "—";
  document.querySelectorAll(".live-lunar-short").forEach((el) => { el.textContent = lunarShort; });

  document.getElementById("stageArchiveCode").textContent =
    `NASA ARCHIVE · ${item.archiveId} · ${item.displayDateEn.toUpperCase()}`;
  document.getElementById("nasaSourceLink").href = item.nasaUrl;
  document.getElementById("placardDate").textContent = `${item.displayDateEn} / ${item.displayDateCn}`;
  document.getElementById("placardArchive").textContent = `${item.archiveId} · NASA 官方原档`;
  document.getElementById("placardNasaLink").href = item.nasaUrl;
  document.getElementById("placardExplanation").textContent =
    item.explanation || "Official NASA Astronomy Picture of the Day archival photograph.";

  renderLunarSvg(lunar);

  const anchorDateStr = state.query.year
    ? `${state.query.year}-${String(state.query.month).padStart(2, "0")}-${String(state.query.day).padStart(2, "0")}`
    : item.date;
  const elapsedDays = Math.max(0, Math.floor((Date.now() - new Date(anchorDateStr).getTime()) / 86400000));
  const elapsedYears = (elapsedDays / 365.25).toFixed(1);
  const lunarLabel = state.birthLunarPhase && state.query.year
    ? `出生当晚（${state.query.year}.${String(state.query.month).padStart(2, "0")}.${String(state.query.day).padStart(2, "0")}）月相`
    : "当日月相";

  document.getElementById("placardLunarText").innerHTML = lunar
    ? `${lunarLabel}：<strong>${lunar.nameCn}</strong>（${lunar.nameEn} · 亮面 ${lunar.illumination}%）<br/>星光已陪伴走过 <strong>${elapsedDays.toLocaleString()}</strong> 天（约 ${elapsedYears} 年）`
    : "";

  const notes = buildCuratorialNotes(item, state.query, lunar, elapsedDays);
  document.getElementById("curateWhat").textContent = notes.what;
  document.getElementById("curateMeaning").textContent = notes.meaning;
  document.getElementById("curateElevation").textContent = notes.elevation;

  syncPersonalCopy();

  document.querySelectorAll(".thumb-item").forEach((btn, idx) => {
    const isSel = idx === state.selectedIndex;
    btn.classList.toggle("selected", isSel);
    if (isSel) btn.setAttribute("aria-current", "true");
    else btn.removeAttribute("aria-current");
  });
}

function renderContactSheet(query, items) {
  const mdLabel = `${query.month} 月 ${query.day} 日`;
  sheetTitle.textContent = query.year
    ? `${query.year} 年 ${mdLabel} · 历年同日真实 NASA 档案（点击挑选）`
    : `历史上 ${mdLabel} 发布的真实 NASA 档案精选（点击挑选）`;
  sheetCount.textContent = `共 ${items.length} 张档案`;

  const visibleItems = state.showAllThumbs ? items : items.slice(0, DEFAULT_THUMB_COUNT);
  const toggleBtn = document.getElementById("btnToggleMore");
  if (toggleBtn) {
    if (items.length > DEFAULT_THUMB_COUNT) {
      toggleBtn.style.display = "inline-block";
      toggleBtn.textContent = state.showAllThumbs ? "收起至 20 张" : `展开全部 ${items.length} 张`;
    } else {
      toggleBtn.style.display = "none";
    }
  }

  sheetStrip.innerHTML = "";
  visibleItems.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `thumb-item${idx === state.selectedIndex ? " selected" : ""}`;
    if (idx === state.selectedIndex) btn.setAttribute("aria-current", "true");

    const imgWrap = document.createElement("div");
    imgWrap.className = "thumb-img-wrap";
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    imgWrap.appendChild(img);
    if (item.isExactBirthday) {
      const badge = document.createElement("span");
      badge.className = "thumb-badge";
      badge.textContent = "出生当年";
      imgWrap.appendChild(badge);
    }

    const meta = document.createElement("div");
    meta.className = "thumb-meta";
    const yearEl = document.createElement("div");
    yearEl.className = "thumb-year";
    yearEl.textContent = `${item.year}.${String(item.month).padStart(2, "0")}.${String(item.day).padStart(2, "0")}`;
    const nameEl = document.createElement("div");
    nameEl.className = "thumb-name";
    nameEl.title = item.title;
    nameEl.textContent = item.title;
    meta.append(yearEl, nameEl);

    btn.append(imgWrap, meta);
    bindThumbImage(img, getImageCandidates(item, 240), item.title);
    btn.addEventListener("mouseenter", () => prefetchStageImage(item), { passive: true });
    btn.addEventListener("click", () => {
      state.selectedIndex = idx;
      applySelectedItem(item, true);
      syncUrl();
    });
    sheetStrip.appendChild(btn);
  });
}

const monthShardCache = new Map();
async function loadMonthShard(month) {
  const mm = String(month).padStart(2, "0");
  if (monthShardCache.has(mm)) return monthShardCache.get(mm);
  const res = await fetch(`./data/${mm}.json`);
  if (!res.ok) throw new Error(`档案分片 ${mm} 加载失败`);
  const shard = await res.json();
  monthShardCache.set(mm, shard);
  return shard;
}

async function loadDateArchive(year, month, day, preferredPhotoDate = null, singleMode = false) {
  if (!isValidGregorianDate(year, month, day)) {
    showToast("请输入 1980–2026 范围内的有效公历日期");
    return;
  }

  stageLoading.classList.add("visible");
  loadingLabel.textContent = "正在调取 NASA 官方天文档案…";

  try {
    const shard = await loadMonthShard(month);
    const rawList = shard[String(day).padStart(2, "0")] || [];
    if (!rawList.length) throw new Error("该日期暂无可用照片档案，请尝试相邻日期。");

    let items = rawList
      .map((rec) => hydrateShardRecord(rec, year))
      .sort((a, b) => (b.isExactBirthday ? 1 : 0) - (a.isExactBirthday ? 1 : 0) || b.year - a.year);

    let selectedIdx = 0;
    if (preferredPhotoDate) {
      const found = items.findIndex((it) => it.date === preferredPhotoDate);
      if (found >= 0) selectedIdx = found;
    }

    if (singleMode && preferredPhotoDate) {
      items = [items[selectedIdx]];
      selectedIdx = 0;
    } else {
      const picked = items[selectedIdx];
      items = [picked, ...items.filter((_, i) => i !== selectedIdx)];
      selectedIdx = 0;
    }

    state.query = { year, month, day };
    state.birthLunarPhase = year ? computeLunarPhase(year, month, day) : null;
    state.items = items;
    state.selectedIndex = selectedIdx;
    state.singlePhotoLoaded = singleMode && items.length === 1;
    state.showAllThumbs = false;

    renderContactSheet(state.query, items);
    applySelectedItem(items[selectedIdx], state.mode !== "gift");
    syncUrl();
  } catch (err) {
    sheetCount.textContent = err.message;
    showToast(err.message);
  } finally {
    stageLoading.classList.remove("visible");
  }
}

// Event Wiring
dateForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const yStr = inputYear.value.trim();
  const y = yStr ? parseInt(yStr, 10) : null;
  loadDateArchive(y, parseInt(inputMonth.value, 10), parseInt(inputDay.value, 10), null, false);
});

const btnRandom = document.getElementById("btnRandom");
if (btnRandom) {
  btnRandom.addEventListener("click", () => {
    const y = 1995 + Math.floor(Math.random() * 31);
    const m = 1 + Math.floor(Math.random() * 12);
    const maxD = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const d = 1 + Math.floor(Math.random() * maxD);
    inputYear.value = String(y);
    inputMonth.value = String(m);
    inputDay.value = String(d);
    loadDateArchive(y, m, d, null, false);
  });
}

document.getElementById("btnToggleMore").addEventListener("click", () => {
  state.showAllThumbs = !state.showAllThumbs;
  renderContactSheet(state.query, state.items);
});

document.querySelectorAll(".style-row").forEach((row) => {
  row.addEventListener("click", () => { setStyle(row.dataset.style); syncUrl(); });
});

document.querySelectorAll(".wall-btn").forEach((btn) => {
  btn.addEventListener("click", () => { setWall(btn.dataset.wall); syncUrl(); });
});

recipientInput.addEventListener("input", () => { state.to = recipientInput.value.trim(); syncPersonalCopy(); syncUrl(); });
senderInput.addEventListener("input", () => { state.from = senderInput.value.trim(); syncPersonalCopy(); syncUrl(); });
dedicationInput.addEventListener("input", () => { state.dedication = dedicationInput.value.trim() || DEFAULT_MSG; syncPersonalCopy(); syncUrl(); });

document.getElementById("btnDevelop").addEventListener("click", () => stage.triggerDevelop());
document.getElementById("btnGiftDevelop").addEventListener("click", () => stage.triggerDevelop());

document.getElementById("btnCopyGiftLink").addEventListener("click", async () => {
  const shareUrl = buildShareUrl(true);
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(shareUrl);
    else {
      const tmp = document.createElement("textarea");
      tmp.value = shareUrl;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      document.body.removeChild(tmp);
    }
    showToast("专属暗房礼物链接已复制，可直接发给 TA");
  } catch (_) {
    window.prompt("复制下方专属礼物链接发给 TA：", shareUrl);
  }
});

document.getElementById("btnPreviewGift").addEventListener("click", () => {
  enterGiftMode(true);
  showToast("预览模式：按 Esc 可返回编辑；真实礼盒链接不可编辑");
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.mode === "gift" && !state.lockedGiftLink) {
    exitGiftMode();
    return;
  }
  if (state.mode !== "curator" || state.items.length < 2) return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    const visibleLen = state.showAllThumbs
      ? state.items.length
      : Math.min(state.items.length, DEFAULT_THUMB_COUNT);
    const delta = e.key === "ArrowRight" ? 1 : -1;
    state.selectedIndex = (state.selectedIndex + delta + visibleLen) % visibleLen;
    applySelectedItem(state.items[state.selectedIndex], true);
    syncUrl();
  }
});

document.getElementById("btnUnsealGift").addEventListener("click", () => {
  const veil = document.getElementById("giftVeil");
  veil.classList.add("unsealing");
  setTimeout(() => {
    document.documentElement.removeAttribute("data-sealed");
    veil.setAttribute("aria-hidden", "true");
    document.documentElement.classList.add("is-revealing");
    stage.triggerDevelop();
  }, 560);
});

async function runExporter(btn, loadingText, fn, successLabel) {
  const item = state.items[state.selectedIndex];
  if (!item) return;
  const orig = btn.textContent;
  btn.disabled = true;
  btn.textContent = loadingText;
  try {
    const dim = await fn(exportCanvas, item, state, getActiveLunarPhase(item));
    showToast(`${successLabel}（${dim.width} × ${dim.height} px）`);
  } catch (err) {
    showToast(err.message || "导出失败，请稍后重试");
  } finally {
    btn.disabled = false;
    btn.textContent = orig;
  }
}

["btnExportPhoto", "btnGiftExportPhoto"].forEach((id) => {
  document.getElementById(id).addEventListener("click", (e) =>
    runExporter(e.currentTarget, "生成超清…", exportStyledPhoto, "600 DPI 超清星图已导出")
  );
});
["btnExportPlacard", "btnGiftExportPlacard"].forEach((id) => {
  document.getElementById(id).addEventListener("click", (e) =>
    runExporter(e.currentTarget, "生成展签…", exportPlacard, "600 DPI 超清展签已导出")
  );
});
["btnExportWallpaper", "btnGiftExportWallpaper"].forEach((id) => {
  document.getElementById(id).addEventListener("click", (e) =>
    runExporter(e.currentTarget, "生成壁纸…", exportPhoneWallpaper, "超清手机锁屏壁纸已导出")
  );
});

// Bootstrap from URL (?g=<encrypted_gift> or studio params)
function initFromUrl() {
  const qs = new URLSearchParams(window.location.search);
  const decoded = qs.get("g") ? decodeGiftToken(qs.get("g")) : null;
  let year, month, day, photo, style, wall, to, from, msg, isGift;

  if (decoded) {
    year = decoded.y ? parseInt(decoded.y, 10) : null;
    month = Math.min(12, Math.max(1, parseInt(decoded.m || "7", 10) || 7));
    day = Math.min(31, Math.max(1, parseInt(decoded.d || "13", 10) || 13));
    photo = decoded.p || null;
    style = decoded.s || "bauhaus";
    wall = decoded.w || "gallery";
    to = (decoded.to || "").trim();
    from = (decoded.from || "").trim();
    msg = (decoded.msg || "").trim() || DEFAULT_MSG;
    isGift = true;
    state.lockedGiftLink = true;
  } else {
    const yParam = qs.get("y");
    year = yParam !== null && yParam.trim() !== "" ? parseInt(yParam, 10) : (qs.has("m") ? null : 2005);
    month = Math.min(12, Math.max(1, parseInt(qs.get("m") || "7", 10) || 7));
    day = Math.min(31, Math.max(1, parseInt(qs.get("d") || "13", 10) || 13));
    photo = qs.get("p") || null;
    style = qs.get("s") || "bauhaus";
    wall = qs.get("w") || "daylight";
    to = (qs.get("to") || "").trim();
    from = (qs.get("from") || "").trim();
    msg = (qs.get("msg") || "").trim() || DEFAULT_MSG;
    isGift = qs.get("mode") === "gift";
    state.lockedGiftLink = isGift;
  }

  state.query = { year, month, day };
  state.to = to;
  state.from = from;
  state.dedication = msg;

  inputYear.value = year ? String(year) : "";
  inputMonth.value = String(month);
  inputDay.value = String(day);
  recipientInput.value = to;
  senderInput.value = from;
  dedicationInput.value = msg;

  setStyle(style);
  setWall(wall);
  syncPersonalCopy();
  if (isGift) enterGiftMode(true);

  loadDateArchive(year, month, day, photo, isGift && Boolean(photo));
}

initFromUrl();
