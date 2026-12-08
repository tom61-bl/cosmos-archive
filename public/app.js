(() => {
  const DEFAULT_MSG = "愿你永远有仰望星空的自由。";

  const state = {
    mode: "curator", // "curator" | "gift"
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
  const rigScene = document.getElementById("rigScene");
  const rigObject = document.getElementById("rigObject");
  const wallShadow = document.getElementById("wallShadow");
  const toastEl = document.getElementById("toast");

  // Populate Month & Day selects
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

  // Toast Notification
  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("visible"), 2600);
  }

  // =========================================================================
  // On-Demand Spring-Damped 3D Physics (Zero Idle CPU / Battery Drain)
  // =========================================================================
  const physics = {
    targetRx: 0,
    targetRy: 0,
    curRx: 0,
    curRy: 0,
    glareX: 50,
    glareY: 50,
    hovering: false,
    rafId: null,
  };

  function startPhysicsLoop() {
    if (physics.rafId === null) {
      physics.rafId = requestAnimationFrame(animatePhysics);
    }
  }

  function animatePhysics() {
    const ease = 0.085;
    physics.curRx += (physics.targetRx - physics.curRx) * ease;
    physics.curRy += (physics.targetRy - physics.curRy) * ease;

    rigObject.style.transform = `rotateX(${physics.curRx.toFixed(3)}deg) rotateY(${physics.curRy.toFixed(3)}deg)`;

    const sx = (-physics.curRy * 2.4).toFixed(2);
    const sy = (22 + physics.curRx * 2.2).toFixed(2);
    wallShadow.style.transform = `translate3d(${sx}px, ${sy}px, -36px) scale(0.96)`;

    const activeSheen = document.querySelector(`#frame-${state.style} .museum-glass-sheen`);
    if (activeSheen) {
      activeSheen.style.opacity = physics.hovering ? "1" : "0";
      activeSheen.style.backgroundPosition = `${(100 - physics.glareX).toFixed(1)}% ${(100 - physics.glareY).toFixed(1)}%`;
    }

    const settled =
      !physics.hovering &&
      Math.abs(physics.targetRx - physics.curRx) < 0.004 &&
      Math.abs(physics.targetRy - physics.curRy) < 0.004;

    if (settled) {
      physics.curRx = 0;
      physics.curRy = 0;
      rigObject.style.transform = "rotateX(0deg) rotateY(0deg)";
      wallShadow.style.transform = "translate3d(0px, 22px, -36px) scale(0.96)";
      physics.rafId = null;
    } else {
      physics.rafId = requestAnimationFrame(animatePhysics);
    }
  }

  rigScene.addEventListener("mousemove", (e) => {
    const rect = rigScene.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    physics.targetRy = (nx - 0.5) * 11;
    physics.targetRx = (0.5 - ny) * 9;
    physics.glareX = nx * 100;
    physics.glareY = ny * 100;
    physics.hovering = true;
    startPhysicsLoop();
  });

  rigScene.addEventListener("mouseleave", () => {
    physics.targetRx = 0;
    physics.targetRy = 0;
    physics.hovering = false;
    startPhysicsLoop();
  });

  // =========================================================================
  // URL State Serialization & Online Gift Mode
  // =========================================================================
  function buildShareUrl(giftMode = true) {
    const url = new URL(window.location.href);
    const params = new URLSearchParams();
    if (state.query.year) params.set("y", String(state.query.year));
    params.set("m", String(state.query.month));
    params.set("d", String(state.query.day));
    const item = state.items[state.selectedIndex];
    if (item && item.date) params.set("p", item.date);
    if (state.style !== "bauhaus") params.set("s", state.style);
    if (state.wall !== "daylight") params.set("w", state.wall);
    if (state.to) params.set("to", state.to);
    if (state.from) params.set("from", state.from);
    if (state.dedication && state.dedication !== DEFAULT_MSG) params.set("msg", state.dedication);
    if (giftMode) params.set("mode", "gift");
    url.search = params.toString();
    return url.toString();
  }

  function syncUrl() {
    if (state.mode === "gift") return;
    try {
      window.history.replaceState(null, "", buildShareUrl(false));
    } catch (_) {
      // Ignore history errors in restricted frames
    }
  }

  function setWall(wall) {
    if (!["daylight", "gallery", "study"].includes(wall)) wall = "daylight";
    state.wall = wall;
    document.documentElement.setAttribute("data-wall", wall);
    document.querySelectorAll(".wall-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.wall === wall);
    });
  }

  function setStyle(style) {
    if (!["bauhaus", "walnut", "polaroid", "observatory", "carbon"].includes(style)) style = "bauhaus";
    state.style = style;
    document.querySelectorAll(".style-row").forEach((r) => {
      r.classList.toggle("active", r.dataset.style === style);
    });
    document.querySelectorAll(".frame-shell").forEach((f) => {
      f.classList.toggle("active", f.id === `frame-${style}`);
    });
  }

  function updateGiftChrome() {
    const yStr = state.query.year ? `${state.query.year} 年 ` : "";
    const dateCn = `${yStr}${state.query.month} 月 ${state.query.day} 日`;
    const veilTitle = state.to ? `致 ${state.to}` : "送给你的那一晚星空";
    const barTitle = state.to ? `致 ${state.to} · ${dateCn}的宇宙` : `${dateCn}的生日宇宙`;

    document.getElementById("giftVeilTitle").textContent = veilTitle;
    document.getElementById("giftVeilMeta").textContent = `${dateCn} · NASA 官方天文档案为你定格的星光`;
    document.getElementById("giftVeilFrom").textContent = state.from ? `—— ${state.from} 赠` : "";
    document.getElementById("giftBarTitle").textContent = barTitle;

    // Update page title for nice link previews / browser tab
    document.title = state.to
      ? `致 ${state.to} — ${dateCn}的宇宙 · Cosmos Archive`
      : "COSMOS ARCHIVE — 生日宇宙策展馆";
  }

  function enterGiftMode(sealed = true) {
    state.mode = "gift";
    document.documentElement.setAttribute("data-mode", "gift");
    if (sealed) {
      document.documentElement.setAttribute("data-sealed", "true");
      const veil = document.getElementById("giftVeil");
      veil.classList.remove("unsealing");
      veil.setAttribute("aria-hidden", "false");
    } else {
      document.documentElement.removeAttribute("data-sealed");
    }
    updateGiftChrome();
  }

  function exitGiftMode() {
    state.mode = "curator";
    document.documentElement.removeAttribute("data-mode");
    document.documentElement.removeAttribute("data-sealed");
    syncUrl();
    if (state.singlePhotoLoaded) {
      const currentPhoto = state.items[state.selectedIndex]?.date || null;
      state.singlePhotoLoaded = false;
      loadDateArchive(state.query.year, state.query.month, state.query.day, currentPhoto, false);
    }
  }

  // =========================================================================
  // Astronomical Lunar Phase SVG Renderer
  // =========================================================================
  function renderLunarSvg(phase) {
    const svg = document.getElementById("lunarSvg");
    if (!phase) {
      svg.innerHTML = "";
      return;
    }
    const f = phase.fraction;
    const r = 15;
    const cx = 18;
    const cy = 18;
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

    svg.innerHTML = `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#222326" stroke="rgba(24,24,23,0.28)" stroke-width="1" />
      ${litPath}
    `;
  }

  function getActiveLunarPhase(item) {
    return state.birthLunarPhase || (item ? item.lunarPhase : null);
  }

  function syncPersonalCopy() {
    const ded = state.dedication || DEFAULT_MSG;
    document.querySelectorAll(".live-dedication").forEach((el) => {
      el.textContent = ded;
    });

    const yStr = state.query.year ? `${state.query.year}.` : "";
    const mdStr = `${String(state.query.month).padStart(2, "0")}.${String(state.query.day).padStart(2, "0")}`;
    const subtag = state.to
      ? `FOR ${state.to} · ${yStr}${mdStr}`
      : `THE UNIVERSE ON ${yStr}${mdStr}`;
    document.getElementById("placardSubtag").textContent = subtag;

    document.getElementById("placardFooterLeft").textContent = state.from
      ? `CURATED BY ${state.from}`
      : "PRIVATE EXHIBITION";
    document.getElementById("placardFooterRight").textContent = "ED. 1 / 1";

    updateGiftChrome();
  }

  // =========================================================================
  // Apply Selected NASA APOD Item to All Frames & Museum Placard
  // =========================================================================
  function triggerDevelopAnimation() {
    document.querySelectorAll(".live-apod-img").forEach((img) => {
      img.classList.remove("is-developing");
      void img.offsetWidth;
      img.classList.add("is-developing");
    });
  }

  function applySelectedItem(item, animate = true) {
    if (!item) return;

    const dateDot = item.date.replace(/-/g, ".");

    document.querySelectorAll(".live-apod-img").forEach((img) => {
      img.src = item.imageUrl;
      img.alt = item.title;
    });
    if (animate) triggerDevelopAnimation();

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

    // Placard fields
    document.getElementById("placardDate").textContent = `${item.displayDateEn} / ${item.displayDateCn}`;
    document.getElementById("placardArchive").textContent = `${item.archiveId} · Official NASA APOD`;
    document.getElementById("placardExplanation").textContent =
      item.explanation || "Official NASA Astronomy Picture of the Day archival photograph.";

    renderLunarSvg(lunar);

    // Anchor "years ago" to real birth year when provided (supports pre-1995 birthdays too!)
    const anchorDateStr = state.query.year
      ? `${state.query.year}-${String(state.query.month).padStart(2, "0")}-${String(state.query.day).padStart(2, "0")}`
      : item.date;
    const elapsedDays = Math.max(0, Math.floor((Date.now() - new Date(anchorDateStr).getTime()) / 86400000));
    const elapsedYears = (elapsedDays / 365.25).toFixed(1);
    const lunarLabel = state.birthLunarPhase && state.query.year
      ? `出生当晚（${state.query.year}.${String(state.query.month).padStart(2, "0")}.${String(state.query.day).padStart(2, "0")}）月相`
      : "当日月相";

    document.getElementById("placardLunarText").innerHTML = lunar
      ? `${lunarLabel}：<strong>${lunar.nameCn}</strong>（${lunar.nameEn} · 亮面 ${lunar.illumination}%）<br/>那一晚抵达地球的星光，至今已陪伴你走过 <strong>${elapsedDays.toLocaleString()}</strong> 天（约 ${elapsedYears} 年）。`
      : "";

    syncPersonalCopy();

    document.querySelectorAll(".thumb-item").forEach((btn, idx) => {
      btn.classList.toggle("selected", idx === state.selectedIndex);
    });
  }

  function renderContactSheet(query, items) {
    const mdLabel = `${query.month} 月 ${query.day} 日`;
    sheetTitle.textContent = query.year
      ? `${query.year} 年 ${mdLabel} 及历年同日真实 NASA 档案（点击自由挑选）`
      : `历史上 ${mdLabel} 发布的真实 NASA 档案精选（点击自由挑选）`;
    sheetCount.textContent = `共检索到 ${items.length} 张真实 NASA 摄影档案`;

    sheetStrip.innerHTML = "";
    items.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `thumb-item${idx === state.selectedIndex ? " selected" : ""}`;
      btn.innerHTML = `
        <div class="thumb-img-wrap">
          <img src="${item.imageUrl}" alt="${item.title}" loading="lazy" />
          ${item.isExactBirthday ? '<span class="thumb-badge">出生当年</span>' : ""}
        </div>
        <div class="thumb-meta">
          <div class="thumb-year">${item.year}.${String(item.month).padStart(2, "0")}.${String(item.day).padStart(2, "0")}</div>
          <div class="thumb-name" title="${item.title}">${item.title}</div>
        </div>
      `;
      btn.addEventListener("click", () => {
        state.selectedIndex = idx;
        applySelectedItem(item, true);
        syncUrl();
      });
      sheetStrip.appendChild(btn);
    });
  }

  // =========================================================================
  // Live NASA Backend Fetch + Static GitHub Pages Client-Side Fallback
  // =========================================================================
  const MONTH_NAMES_EN = [
    "", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  function computeLunarPhaseClient(year, month, day) {
    const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
    const target = Date.UTC(year, month - 1, day, 12, 0, 0);
    const synodic = 29.53058867;
    const days = (target - ref) / 86400000;
    const age = ((days % synodic) + synodic) % synodic;
    const frac = age / synodic;
    const illum = Math.round(((1 - Math.cos(2 * Math.PI * frac)) / 2) * 100);

    let nameEn = "Waning Crescent", nameCn = "残月";
    if (age < 1.85 || age >= 27.68) { nameEn = "New Moon"; nameCn = "新月"; }
    else if (age < 5.54) { nameEn = "Waxing Crescent"; nameCn = "蛾眉月"; }
    else if (age < 9.23) { nameEn = "First Quarter"; nameCn = "上弦月"; }
    else if (age < 12.92) { nameEn = "Waxing Gibbous"; nameCn = "盈凸月"; }
    else if (age < 16.61) { nameEn = "Full Moon"; nameCn = "满月"; }
    else if (age < 20.30) { nameEn = "Waning Gibbous"; nameCn = "亏凸月"; }
    else if (age < 23.99) { nameEn = "Last Quarter"; nameCn = "下弦月"; }

    return {
      age: Number(age.toFixed(1)),
      fraction: Number(frac.toFixed(4)),
      illumination: illum,
      nameEn,
      nameCn,
    };
  }

  function normalizeClientApod(raw, exactYear) {
    if (!raw || raw.media_type !== "image" || !raw.url) return null;
    const [y, m, d] = raw.date.split("-").map((n) => parseInt(n, 10));
    const yy = String(y % 100).padStart(2, "0");
    const archiveId = `AP${yy}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;
    return {
      date: raw.date,
      displayDateEn: `${MONTH_NAMES_EN[m]} ${d}, ${y}`,
      displayDateCn: `${y}年${m}月${d}日`,
      year: y,
      month: m,
      day: d,
      archiveId,
      title: raw.title || `Astronomy Picture of the Day (${raw.date})`,
      credit: (raw.copyright || "NASA / APOD").replace(/\s+/g, " ").trim(),
      explanation: raw.explanation || "",
      rawImageUrl: raw.hdurl || raw.url,
      imageUrl: raw.url,
      nasaUrl: `https://apod.nasa.gov/apod/ap${yy}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}.html`,
      lunarPhase: computeLunarPhaseClient(y, m, d),
      isExactBirthday: exactYear !== null && y === exactYear,
    };
  }

  let bundledArchivePromise = null;
  function loadBundledArchive() {
    if (!bundledArchivePromise) {
      bundledArchivePromise = fetch("./apod-archive.json")
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);
    }
    return bundledArchivePromise;
  }

  async function fetchClientSingleApod(y, m, d, exactYear) {
    const dateKey = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const cacheKey = `cosmos_apod_v1_${dateKey}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.imageUrl) {
          parsed.isExactBirthday = exactYear !== null && y === exactYear;
          return parsed;
        }
        return null;
      }
    } catch (_) {}

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(`https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY&date=${dateKey}`, {
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      const raw = await res.json();
      const item = normalizeClientApod(raw, exactYear);
      try { localStorage.setItem(cacheKey, JSON.stringify(item || { imageUrl: null })); } catch (_) {}
      return item;
    } catch (_) {
      return null;
    }
  }

  async function fetchStaticApodCollection(year, month, day, preferredPhotoDate, singleMode) {
    const birthLunar = year ? computeLunarPhaseClient(year, month, day) : null;
    const bundled = await loadBundledArchive();

    // 1. Instant match from verified bundled NASA archive (0ms, immune to api.nasa.gov 503/429)
    if (singleMode && preferredPhotoDate) {
      const exactBundled = bundled.find((it) => it.date === preferredPhotoDate);
      if (exactBundled) {
        return {
          query: { year, month, day },
          birthLunarPhase: birthLunar,
          count: 1,
          items: [{ ...exactBundled, isExactBirthday: year !== null && exactBundled.year === year }],
        };
      }
    }

    const sameDayBundled = bundled
      .filter((it) => it.month === month && it.day === day)
      .map((it) => ({ ...it, isExactBirthday: year !== null && it.year === year }))
      .sort((a, b) => (b.isExactBirthday ? 1 : 0) - (a.isExactBirthday ? 1 : 0) || b.year - a.year);

    if (sameDayBundled.length >= 3) {
      return {
        query: { year, month, day },
        birthLunarPhase: birthLunar,
        count: sameDayBundled.length,
        items: sameDayBundled.slice(0, 8),
      };
    }

    // 2. Live fetch from NASA APOD API
    if (singleMode && preferredPhotoDate && /^\d{4}-\d{2}-\d{2}$/.test(preferredPhotoDate)) {
      const [py, pm, pd] = preferredPhotoDate.split("-").map((n) => parseInt(n, 10));
      const one = await fetchClientSingleApod(py, pm, pd, year);
      if (one) {
        return {
          query: { year, month, day },
          birthLunarPhase: birthLunar,
          count: 1,
          items: [one],
        };
      }
    }

    const nowYear = new Date().getFullYear();
    const candidates = [];
    if (year && year >= 1995 && year <= nowYear) candidates.push(year);
    for (const y of [2024, 2022, 2019, 2015, 2005]) {
      if (y <= nowYear && !candidates.includes(y)) candidates.push(y);
      if (candidates.length >= 4) break;
    }

    const settled = await Promise.all(candidates.map((y) => fetchClientSingleApod(y, month, day, year)));
    const liveItems = settled.filter(Boolean);
    if (liveItems.length > 0) {
      return {
        query: { year, month, day },
        birthLunarPhase: birthLunar,
        count: liveItems.length,
        items: liveItems,
      };
    }

    // 3. Graceful curated fallback if api.nasa.gov is returning 503/429
    if (bundled.length > 0) {
      const fallbackItems = bundled.slice(0, 8).map((it) => ({ ...it, isExactBirthday: false }));
      return {
        query: { year, month, day },
        birthLunarPhase: birthLunar,
        count: fallbackItems.length,
        items: fallbackItems,
        fallbackNotice: "NASA 实时接口当前维护中（503），已为你展示精选官方馆藏星图；你的出生当晚月相已精确计算。",
      };
    }

    return { query: { year, month, day }, birthLunarPhase: birthLunar, count: 0, items: [] };
  }

  async function loadDateArchive(year, month, day, preferredPhotoDate = null, singleMode = false) {
    stageLoading.classList.add("visible");
    loadingLabel.textContent = singleMode
      ? "正在从 NASA 官方档案库调取为你封存的星光…"
      : year
        ? `正在并行检索 ${year} 年 ${month} 月 ${day} 日及历年同日真实 NASA 星图…`
        : `正在并行检索历年 ${month} 月 ${day} 日真实 NASA 星图…`;
    sheetCount.textContent = "检索中…";

    try {
      let data = null;
      const isStaticHost = window.location.hostname.endsWith("github.io");

      if (!isStaticHost) {
        try {
          const params = new URLSearchParams({ month: String(month), day: String(day) });
          if (year) params.set("year", String(year));
          if (singleMode && preferredPhotoDate) {
            params.set("photo", preferredPhotoDate);
            params.set("single", "1");
          }
          const res = await fetch(`./api/apod?${params.toString()}`);
          const ctype = res.headers.get("content-type") || "";
          if (res.ok && ctype.includes("application/json")) {
            data = await res.json();
          } else if (res.status === 400 && ctype.includes("application/json")) {
            const errData = await res.json();
            throw new Error(errData.error || "请输入有效的日期");
          }
        } catch (backendErr) {
          if (backendErr.message && backendErr.message.includes("有效")) throw backendErr;
        }
      }

      // Static hosting (GitHub Pages): bundled verified NASA archive + live NASA API
      if (!data) {
        data = await fetchStaticApodCollection(year, month, day, preferredPhotoDate, singleMode);
      }

      if (!data || !data.items || data.items.length === 0) {
        throw new Error("NASA 官方接口当前较忙或该日期为视频档案，请稍后重试或换一个相邻日期。");
      }

      state.query = data.query;
      state.birthLunarPhase = data.birthLunarPhase || null;
      state.items = data.items;
      state.singlePhotoLoaded = singleMode && data.items.length === 1;

      let idx = 0;
      if (preferredPhotoDate) {
        const found = data.items.findIndex((it) => it.date === preferredPhotoDate);
        if (found >= 0) idx = found;
      }
      state.selectedIndex = idx;

      renderContactSheet(data.query, data.items);
      applySelectedItem(data.items[idx], state.mode !== "gift");
      syncUrl();
      if (data.fallbackNotice) showToast(data.fallbackNotice);
    } catch (err) {
      sheetCount.textContent = err.message;
      showToast(err.message);
    } finally {
      stageLoading.classList.remove("visible");
    }
  }

  dateForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const y = inputYear.value.trim();
    const m = parseInt(inputMonth.value, 10);
    const d = parseInt(inputDay.value, 10);
    loadDateArchive(y ? parseInt(y, 10) : null, m, d, null, false);
  });

  // =========================================================================
  // Event Listeners: Style, Wall, Personalization, Gift Share & Unseal
  // =========================================================================
  document.querySelectorAll(".style-row").forEach((row) => {
    row.addEventListener("click", () => {
      setStyle(row.dataset.style);
      syncUrl();
    });
  });

  document.querySelectorAll(".wall-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      setWall(btn.dataset.wall);
      syncUrl();
    });
  });

  recipientInput.addEventListener("input", () => {
    state.to = recipientInput.value.trim();
    syncPersonalCopy();
    syncUrl();
  });

  senderInput.addEventListener("input", () => {
    state.from = senderInput.value.trim();
    syncPersonalCopy();
    syncUrl();
  });

  dedicationInput.addEventListener("input", () => {
    state.dedication = dedicationInput.value.trim() || DEFAULT_MSG;
    syncPersonalCopy();
    syncUrl();
  });

  document.getElementById("btnDevelop").addEventListener("click", triggerDevelopAnimation);

  document.getElementById("btnCopyGiftLink").addEventListener("click", async () => {
    const shareUrl = buildShareUrl(true);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const tmp = document.createElement("textarea");
        tmp.value = shareUrl;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        document.body.removeChild(tmp);
      }
      showToast("专属礼物链接已复制，可直接发给 TA");
    } catch (_) {
      window.prompt("复制下方专属礼物链接发给 TA：", shareUrl);
    }
  });

  document.getElementById("btnPreviewGift").addEventListener("click", () => {
    enterGiftMode(true);
  });

  document.getElementById("btnUnsealGift").addEventListener("click", () => {
    const veil = document.getElementById("giftVeil");
    veil.classList.add("unsealing");
    setTimeout(() => {
      document.documentElement.removeAttribute("data-sealed");
      veil.setAttribute("aria-hidden", "true");
      triggerDevelopAnimation();
    }, 620);
  });

  document.getElementById("btnExitGiftMode").addEventListener("click", exitGiftMode);

  // =========================================================================
  // 300 DPI Print-Ready Canvas Exporters (CJK-Safe + Fonts Ready + Paper Grain)
  // =========================================================================
  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("星图加载失败，请稍后重试"));
      img.src = src;
    });
  }

  function downloadCanvas(canvas, filename) {
    const a = document.createElement("a");
    a.download = filename;
    a.href = canvas.toDataURL("image/png");
    a.click();
  }

  // Handles both English words and CJK characters without overflowing maxW
  function wrapCanvasText(ctx, text, x, y, maxW, lineH, maxLines = 99) {
    const tokens = String(text || "").match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|[^\s\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+|\s+/g) || [];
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

  // Subtle tactile cotton-paper grain on exported 300 DPI canvases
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

  async function exportStyledPhoto(triggerBtn) {
    const item = state.items[state.selectedIndex];
    if (!item) return;

    const origText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = "生成 300 DPI…";
    }

    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const img = await loadImageElement(item.imageUrl);
      const canvas = document.getElementById("exportCanvas");
      const ctx = canvas.getContext("2d");
      const dateDot = item.date.replace(/-/g, ".");
      const ded = state.dedication;
      const lunar = getActiveLunarPhase(item);

      if (state.style === "polaroid" || state.style === "carbon") {
        const W = 1200, H = 1520;
        canvas.width = W; canvas.height = H;
        const isCarbon = state.style === "carbon";

        ctx.fillStyle = isCarbon ? "#16171a" : "#f6f4ee";
        ctx.fillRect(0, 0, W, H);
        drawPaperGrain(ctx, W, H, isCarbon);

        const px = 76, py = 76, pw = W - 152, ph = 980;
        ctx.fillStyle = "#08090c";
        ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
        drawCoverImage(ctx, img, px, py, pw, ph);

        ctx.fillStyle = isCarbon ? "#f0eee9" : "#1f1d1a";
        ctx.font = "500 44px 'Newsreader', 'Noto Serif SC', Georgia, serif";
        ctx.fillText(item.title, px, 1166, pw - 210);

        ctx.textAlign = "right";
        ctx.fillStyle = isCarbon ? "#7c7a74" : "#8c8478";
        ctx.font = "24px 'IBM Plex Mono', monospace";
        ctx.fillText(dateDot, W - px, 1164);
        ctx.textAlign = "left";

        ctx.fillStyle = isCarbon ? "#b4b0a8" : "#4f4a43";
        ctx.font = "30px 'Newsreader', 'Noto Serif SC', serif";
        wrapCanvasText(ctx, ded, px, 1228, pw, 44, 2);

        ctx.fillStyle = isCarbon ? "rgba(255,255,255,0.12)" : "rgba(24,24,23,0.12)";
        ctx.fillRect(px, 1345, pw, 2);

        ctx.fillStyle = isCarbon ? "#6f6d68" : "#8f897f";
        ctx.font = "21px 'IBM Plex Mono', monospace";
        ctx.fillText(`NASA · ${item.archiveId}`, px, 1400);
        ctx.textAlign = "right";
        const rightFoot = state.to
          ? `FOR ${state.to.toUpperCase()}`
          : (isCarbon ? "SILVER GELATIN ARCHIVE" : "PEARL COTTON EDITION");
        ctx.fillText(rightFoot, W - px, 1400);
        ctx.textAlign = "left";
      } else if (state.style === "walnut") {
        const W = 1800, H = 1200;
        canvas.width = W; canvas.height = H;
        ctx.fillStyle = "#f2efe8";
        ctx.fillRect(0, 0, W, H);
        drawPaperGrain(ctx, W, H, false);

        const padX = 110, padTop = 92, iw = W - padX * 2, ih = 830;
        ctx.fillStyle = "#d5cfc3";
        ctx.fillRect(padX - 10, padTop - 10, iw + 20, ih + 20);
        drawCoverImage(ctx, img, padX, padTop, iw, ih);

        const bw = 720, bh = 132, bx = (W - bw) / 2, by = 988;
        const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
        grad.addColorStop(0, "#c8b27c");
        grad.addColorStop(0.5, "#ad955c");
        grad.addColorStop(1, "#987f47");
        ctx.fillStyle = grad;
        ctx.fillRect(bx, by, bw, bh);

        ctx.textAlign = "center";
        ctx.fillStyle = "#241b0c";
        ctx.font = "18px 'IBM Plex Mono', monospace";
        ctx.fillText(`NASA · APOD ARCHIVE · ${item.archiveId}`, W / 2, by + 34);
        ctx.font = "600 30px 'Newsreader', 'Noto Serif SC', Georgia, serif";
        ctx.fillText(`${item.title}  ·  ${dateDot}`, W / 2, by + 76, bw - 44);
        ctx.font = "22px 'Newsreader', 'Noto Serif SC', Georgia, serif";
        ctx.fillText(ded, W / 2, by + 110, bw - 44);
        ctx.textAlign = "left";
      } else if (state.style === "observatory") {
        // Palomar Observatory Glass Plate (Anodized Dark Aluminum + Precision Ticks + Telemetry)
        const W = 1800, H = 1260;
        canvas.width = W; canvas.height = H;
        ctx.fillStyle = "#111214";
        ctx.fillRect(0, 0, W, H);
        drawPaperGrain(ctx, W, H, true);

        const pad = 74;
        ctx.strokeStyle = "rgba(242,240,235,0.16)";
        ctx.lineWidth = 2;
        ctx.strokeRect(28, 28, W - 56, H - 56);

        ctx.fillStyle = "#9d9a92";
        ctx.font = "20px 'IBM Plex Mono', monospace";
        ctx.fillText(`NASA / GSFC · ARCHIVAL PLATE ${item.archiveId}`, pad, 86);
        ctx.textAlign = "right";
        ctx.fillText(dateDot, W - pad, 86);
        ctx.textAlign = "left";

        const ix = pad, iy = 112, iw = W - pad * 2, ih = 910;
        drawCoverImage(ctx, img, ix, iy, iw, ih);

        // Precision corner fiducial ticks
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

        // Telemetry footer
        const ty = iy + ih + 52;
        ctx.fillStyle = "#77746d";
        ctx.font = "17px 'IBM Plex Mono', monospace";
        ctx.fillText("SUBJECT", pad, ty);
        ctx.fillText("LUNAR PHASE", pad + 680, ty);
        ctx.textAlign = "right";
        ctx.fillText("CREDIT", W - pad, ty);
        ctx.textAlign = "left";

        ctx.fillStyle = "#f2f0eb";
        ctx.font = "500 25px 'Inter', 'Noto Sans SC', sans-serif";
        ctx.fillText(item.title, pad, ty + 38, 640);
        ctx.fillText(lunar ? `${lunar.nameCn} (${lunar.illumination}%)` : "—", pad + 680, ty + 38, 420);
        ctx.textAlign = "right";
        ctx.fillText(item.credit, W - pad, ty + 38, 520);
        ctx.textAlign = "left";
      } else {
        // Bauhaus Minimalist Suspension Print (Crisp Gallery White Card + Swiss Grid)
        const W = 1800, H = 1220;
        canvas.width = W; canvas.height = H;
        ctx.fillStyle = "#f9f8f5";
        ctx.fillRect(0, 0, W, H);
        drawPaperGrain(ctx, W, H, false);

        const pad = 64, imgH = 930, iw = W - pad * 2;
        drawCoverImage(ctx, img, pad, pad, iw, imgH);

        // Minimalist corner registration pins
        ctx.fillStyle = "#b5b2aa";
        [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]].forEach(([px, py]) => {
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
        });

        const by = pad + imgH + 56;
        ctx.fillStyle = "#171716";
        ctx.font = "600 34px 'Inter', 'Noto Sans SC', sans-serif";
        ctx.fillText(item.title, pad, by, 1220);

        ctx.fillStyle = "#5a5853";
        ctx.font = "21px 'IBM Plex Mono', monospace";
        ctx.fillText(`${item.archiveId}  ·  ${item.displayDateEn}  ·  ${item.credit}`, pad, by + 44, 1240);

        ctx.textAlign = "right";
        ctx.fillStyle = "#171716";
        ctx.font = "600 26px 'Inter', sans-serif";
        ctx.fillText("NASA · APOD", W - pad, by);
        ctx.fillStyle = "#7a7770";
        ctx.font = "21px 'IBM Plex Mono', monospace";
        ctx.fillText(dateDot, W - pad, by + 44);
        ctx.textAlign = "left";
      }

      downloadCanvas(canvas, `CosmosArchive_${item.date}_${state.style}_300DPI.png`);
      showToast("300 DPI 星图已导出");
    } catch (err) {
      if (item && item.rawImageUrl && /^https?:\/\//.test(item.imageUrl)) {
        window.open(item.rawImageUrl, "_blank", "noopener");
        showToast("静态版受 NASA 跨域限制，已为你打开高清原图（展签可直接导出）");
      } else {
        showToast(err.message || "导出失败，请重试");
      }
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = origText;
      }
    }
  }

  // Export 2: 300 DPI Museum Exhibition Placard (90mm x 120mm => 1063 x 1417 px)
  async function exportPlacard(triggerBtn) {
    const item = state.items[state.selectedIndex];
    if (!item) return;

    const origText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = "生成展签…";
    }

    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;

      const canvas = document.getElementById("exportCanvas");
      const W = 1063, H = 1417;
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext("2d");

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
      y += 68;

      ctx.fillStyle = "#141413";
      ctx.font = "600 50px 'Newsreader', 'Noto Serif SC', Georgia, serif";
      y = wrapCanvasText(ctx, item.title, m, y, W - m * 2, 60, 2);
      y += 18;

      const lunar = getActiveLunarPhase(item);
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

      ctx.fillStyle = "#3d3b37";
      ctx.font = "22px 'Inter', 'Noto Sans SC', sans-serif";
      const maxExpLines = Math.max(4, Math.floor((H - 140 - y) / 34));
      wrapCanvasText(ctx, item.explanation || "", m, y, W - m * 2, 34, maxExpLines);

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

      downloadCanvas(canvas, `CosmosArchive_${item.date}_Placard_300DPI.png`);
      showToast("300 DPI 美术馆展签已导出");
    } catch (err) {
      showToast(err.message || "展签导出失败");
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = origText;
      }
    }
  }

  document.getElementById("btnExportPhoto").addEventListener("click", (e) => exportStyledPhoto(e.currentTarget));
  document.getElementById("btnExportPlacard").addEventListener("click", (e) => exportPlacard(e.currentTarget));
  document.getElementById("btnGiftExportPhoto").addEventListener("click", (e) => exportStyledPhoto(e.currentTarget));
  document.getElementById("btnGiftExportPlacard").addEventListener("click", (e) => exportPlacard(e.currentTarget));

  // =========================================================================
  // Bootstrap from URL Parameters (Supports Direct Shared Gift Links!)
  // =========================================================================
  function initFromUrl() {
    const qs = new URLSearchParams(window.location.search);
    const yParam = qs.get("y");
    const year = yParam !== null && yParam.trim() !== "" ? parseInt(yParam, 10) : (qs.has("m") ? null : 2005);
    const month = Math.min(12, Math.max(1, parseInt(qs.get("m") || "7", 10) || 7));
    const day = Math.min(31, Math.max(1, parseInt(qs.get("d") || "13", 10) || 13));
    const photo = qs.get("p") || null;
    const style = qs.get("s") || "bauhaus";
    const wall = qs.get("w") || "daylight";
    const to = (qs.get("to") || "").trim();
    const from = (qs.get("from") || "").trim();
    const msg = (qs.get("msg") || "").trim() || DEFAULT_MSG;
    const isGift = qs.get("mode") === "gift";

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

    if (isGift) {
      enterGiftMode(true);
    }

    loadDateArchive(year, month, day, photo, isGift && Boolean(photo));
  }

  initFromUrl();
})();
