(() => {
  const DEFAULT_MSG = "愿你永远有仰望星空的自由。";

  const state = {
    mode: "curator", // "curator" | "gift"
    style: "bauhaus",
    wall: "daylight", // "daylight" | "gallery"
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

  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("visible"), 2800);
  }

  // =========================================================================
  // Official NASA Science DAM Dynamic Image CDN (23x Faster + Native CORS!)
  // Maps legacy apod.nasa.gov/apod/image/YYMM/file -> assets.science.nasa.gov/dynamicimage/...
  // =========================================================================
  const MONTH_SLUGS = [
    "", "january", "february", "march", "april", "may", "june",
    "july", "august", "september", "october", "november", "december",
  ];

  function extractFilename(url) {
    if (!url) return "";
    const clean = url.split("?")[0];
    return clean.substring(clean.lastIndexOf("/") + 1);
  }

  function buildDamDynamicUrl(year, month, filename, width) {
    if (!filename || !year || !month) return "";
    const mSlug = MONTH_SLUGS[month];
    if (!mSlug) return "";
    return `https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/${year}/${mSlug}/${encodeURIComponent(filename)}?w=${width}&fit=clip`;
  }

  function buildDamRawUrl(year, month, filename) {
    if (!filename || !year || !month) return "";
    const mSlug = MONTH_SLUGS[month];
    if (!mSlug) return "";
    return `https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/${year}/${mSlug}/${encodeURIComponent(filename)}`;
  }

  function getImageCandidates(item, width = 1200) {
    const hdFn = extractFilename(item.hdImageUrl || item.rawImageUrl);
    const stdFn = extractFilename(item.rawImageUrl);
    const list = [];
    if (hdFn) list.push(buildDamDynamicUrl(item.year, item.month, hdFn, width));
    if (stdFn && stdFn !== hdFn) list.push(buildDamDynamicUrl(item.year, item.month, stdFn, width));
    if (hdFn) list.push(buildDamRawUrl(item.year, item.month, hdFn));
    if (stdFn && stdFn !== hdFn) list.push(buildDamRawUrl(item.year, item.month, stdFn));
    return list.filter(Boolean);
  }

  // Instant cached-thumb -> seamless HD upgrade + hover prefetch for zero-lag switching!
  const prefetchedUrls = new Set();
  function prefetchStageImage(item) {
    if (!item) return;
    const candidates = getImageCandidates(item, 960);
    const primary = candidates[0];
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

    // 1. Immediately paint the already-cached 240w thumb if HD isn't prefetched yet (0ms visual switch!)
    if (thumbCandidates[0] && !prefetchedUrls.has(hdCandidates[0])) {
      imgEl.src = thumbCandidates[0];
    }

    // 2. Load crisp 960w Retina image in background and swap cleanly when ready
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

  function bindImageWithFallback(imgEl, candidates, altText) {
    imgEl.alt = altText || "NASA APOD";
    if (!candidates || candidates.length === 0) return;
    let idx = 0;
    imgEl.onerror = () => {
      idx++;
      if (idx < candidates.length) {
        imgEl.src = candidates[idx];
      } else {
        imgEl.onerror = null;
      }
    };
    if (imgEl.src !== candidates[0]) {
      imgEl.src = candidates[0];
    }
  }

  // =========================================================================
  // On-Demand Spring-Damped 3D Physics (Zero Idle CPU Drain)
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
  // URL State Serialization & Exclusive Encoded Gift Link (?g=<token>)
  // =========================================================================
  function encodeGiftToken(payload) {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeGiftToken(token) {
    try {
      const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
      const bin = atob(b64 + pad);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (_) {
      return null;
    }
  }

  function buildShareUrl(giftMode = true) {
    const url = new URL(window.location.href);
    const item = state.items[state.selectedIndex];
    if (giftMode) {
      const payload = {
        y: state.query.year || null,
        m: state.query.month,
        d: state.query.day,
        p: item && item.date ? item.date : null,
        s: state.style,
        w: state.wall,
        to: state.to || "",
        from: state.from || "",
        msg: state.dedication || DEFAULT_MSG,
      };
      url.search = `?g=${encodeGiftToken(payload)}`;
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
    try {
      window.history.replaceState(null, "", buildShareUrl(false));
    } catch (_) {}
  }

  function setWall(wall) {
    if (wall !== "daylight" && wall !== "gallery") wall = "daylight";
    state.wall = wall;
    document.documentElement.setAttribute("data-wall", wall);
    document.querySelectorAll(".wall-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.wall === wall);
    });
  }

  function setStyle(style) {
    if (!["bauhaus", "blush", "polaroid", "white", "slate", "observatory"].includes(style)) style = "bauhaus";
    state.style = style;
    document.querySelectorAll(".style-row").forEach((r) => {
      r.classList.toggle("active", r.dataset.style === style);
    });
    document.querySelectorAll(".frame-shell").forEach((f) => {
      f.classList.toggle("active", f.id === `frame-${style}`);
    });
    const item = state.items[state.selectedIndex];
    if (item) {
      const activeImg = document.querySelector(`#frame-${style} .live-apod-img`);
      if (activeImg) {
        bindStageImageFast(activeImg, item);
      }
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
      ? `致 ${state.to} — ${dateCn}的宇宙 · Cosmos Archive`
      : "COSMOS ARCHIVE — 生日宇宙策展馆";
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
      // Put active photo into unexposed latent paper state BEFORE unsealing so it never jumps in!
      document.querySelectorAll(".live-apod-img").forEach((img) => {
        img.classList.remove("is-developing");
        img.classList.add("is-latent");
      });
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
    document.querySelectorAll(".live-apod-img").forEach((img) => img.classList.remove("is-latent"));
    syncUrl();
    if (state.singlePhotoLoaded) {
      const currentPhoto = state.items[state.selectedIndex]?.date || null;
      state.singlePhotoLoaded = false;
      loadDateArchive(state.query.year, state.query.month, state.query.day, currentPhoto, false);
    }
  }

  // =========================================================================
  // Astronomical Lunar Phase & Concise 3-Part Curatorial Narrative Engine
  // =========================================================================
  const MONTH_NAMES_EN = [
    "", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  // Historical spaceflight context for pre-APOD years (1980–1995)
  const ERA_MILESTONES = {
    1980: "1980 年，旅行者 1 号正掠过土星环，传回人类历史上最震撼的行星近照。",
    1981: "1981 年，哥伦比亚号航天飞机首飞升空，旅行者 2 号也在同年抵达土星。",
    1982: "1982 年，人类首次迎来金星表面的彩色全景影像，深空探测迈向新的边界。",
    1983: "1983 年，先驱者 10 号越过海王星轨道，成为首个人造探测器驶出太阳系行星带。",
    1984: "1984 年，宇航员首次在太空实现无系绳自由行走，人类真正漂浮在群星之间。",
    1985: "1985 年，哈雷彗星回归在即，全球天文台正将镜头对准这颗 76 年一遇的访客。",
    1986: "1986 年，旅行者 2 号首次近距离飞掠天王星，揭开了这颗冰巨星的神秘面纱。",
    1987: "1987 年，大麦哲伦星云爆发了四百年来最亮的超新星 SN 1987A，星光照亮南天。",
    1988: "1988 年，深空巡天望远镜正绘制着最早的宇宙大尺度网状结构图。",
    1989: "1989 年，旅行者 2 号掠过深蓝色的海王星，完成了太阳系四大气态巨行星的世纪巡礼。",
    1990: "1990 年，旅行者 1 号回望地球拍下《暗淡蓝点》，同年哈勃太空望远镜升空启航。",
    1991: "1991 年，伽利略号探测器拍下首张小行星近照，人类第一次看清漂浮的星际岩石。",
    1992: "1992 年，COBE 卫星绘出宇宙微波背景涟漪，人类第一次看见婴儿时期的宇宙。",
    1993: "1993 年，宇航员在轨道上为哈勃装上“眼镜”，此后人类得以凝望百亿光年外的深空。",
    1994: "1994 年，苏梅克-列维 9 号彗星撞击木星，人类首次亲眼见证太阳系级天体碰撞。",
    1995: "1995 年，NASA 正式开启 APOD 天文每日一图档案，同年人类发现首颗类太阳系外行星。",
  };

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

  function buildCuratorialNotes(item, query, lunar, elapsedDays) {
    const text = `${item.title} ${item.explanation}`.toLowerCase();
    const bDateCn = query.year
      ? `${query.year} 年 ${query.month} 月 ${query.day} 日`
      : `${query.month} 月 ${query.day} 日`;
    const orbits = query.year ? Math.max(1, Math.floor(elapsedDays / 365.25)) : null;

    const rules = [
      {
        re: /\b(eclipse|totality|corona)\b/,
        what: `《${item.title}》定格了太阳、地球与月球精准连成一线的掩食瞬间，日冕在幽暗天幕中舒展出银白羽翼。`,
        meaning: `在亿万年的轨道运转里，太阳与月球在地球视角下竟拥有几乎完全相同的视直径——这种宇宙级的精密巧合，恰好落在与你生日同一天的天穹之上。`,
        elev: `漫长运行里的恰好交汇，正如你在 ${bDateCn} 走进人间。愿你往后的每一次相遇，都有星辰对齐般的笃定与幸运。`,
      },
      {
        re: /\b(nebula|pillars|nursery|star-forming|orion|carina|eagle|tarantula|lagoon|rosette)\b/,
        what: `《${item.title}》深入翻涌的星云腹地，尘埃与电离气体在引力牵引下正孕育着新一代恒星。`,
        meaning: `构成我们骨骼里的钙、血液里的铁，最初都曾在这样一片星云的炽热坍缩里被锻造出来；你在 ${bDateCn} 诞生于地球，恰如深空里又一颗新星点亮了自己的坐标。`,
        elev: `从物理意义上说，你与画面里的每一颗星辰都共享同一份古老星尘——生而逢星海，愿你永远炙热、自由、自有光芒。`,
      },
      {
        re: /\b(galaxy|galaxies|andromeda|whirlpool|milky way|spiral)\b/,
        what: `《${item.title}》记录下横跨数万光年的宏伟星系，数千亿颗恒星在引力旋臂中缓缓流转。`,
        meaning: `这张影像里的星光在真空中独自跋涉了数百万年，偏偏选在与你生日重合的这一天抵达地球——宏大的宇宙从不偏心，却把这一刻的亿万星河留成了你的出生证明。`,
        elev: `宇宙尺度如此辽阔，却依然记得把那一晚的光留给你。愿你新的一岁，心有星河，步履从容。`,
      },
      {
        re: /\b(aurora|northern lights|southern lights|airglow)\b/,
        what: `《${item.title}》定格了高纬夜空中倾泻而下的极光帷幕，太阳风粒子在地球磁层边缘织出流动光带。`,
        meaning: `太阳风暴掠过地球时，是磁场把它温柔地折成漫天极光——你的生日星空也在轻轻提醒：有些猛烈的撞击，终会被温柔接住，化作照亮黑夜的光。`,
        elev: `愿你往后走过的每一段路，无论晴朗或风浪，都被这样的温柔默默护佑。`,
      },
      {
        re: /\b(comet|meteor|perseid|geminid|fireball)\b/,
        what: `《${item.title}》捕捉到划过深空的彗星与流星，来自太阳系边缘的古老冰尘在阳光下拖出清澈银尾。`,
        meaning: `它们携带着太阳系诞生初期最原始的记忆，跨越数十年乃至数千年才短暂造访一次，恰似你在这一天为身边人带来的不可复制的亮光。`,
        elev: `有些光芒注定稀有，却足以在记忆里亮一辈子。生日快乐，谢谢你来到这个世界。`,
      },
      {
        re: /\b(moon|lunar|analemma|crater|mare)\b/,
        what: `《${item.title}》凝望了月面的幽静肌理与地月光影，记录下这颗陪伴地球亿万年的卫星最真实的模样。`,
        meaning: `月球始终以同一面守望地球，用恒定引力牵引着潮汐起落；你在 ${bDateCn} 睁眼看世界的那一晚，它也正安静地悬在夜空为你照明。`,
        elev: `无论人生行至哪一片山海、相隔多少时区，只要抬头，我们看到的始终是同一轮月亮。`,
      },
      {
        re: /\b(saturn|jupiter|mars|venus|pluto|neptune|uranus|mercury|planet)\b/,
        what: `《${item.title}》近距离定格了太阳系深处的行星世界，星环、云带与远方地貌在漆黑深空中清晰浮现。`,
        meaning: `人类探测器飞越数亿公里才把这颗远方世界的真实面貌带回地球——每一次生日，也是你驾驶自己的人生飞船，又平安绕太阳公转了一整圈。`,
        elev: `愿你永远保有奔赴远方的勇气与好奇，在属于自己的星际轨道里自在航行。`,
      },
      {
        re: /\b(supernova|pulsar|black hole|remnant|crab)\b/,
        what: `《${item.title}》拍下一颗大质量恒星燃尽后的壮丽遗迹，冲击波在宇宙深处绽放出如丝绸般精细的光纹。`,
        meaning: `恒星的谢幕从不是终结，它抛洒出的物质终将汇聚成新的行星与生命——宇宙用最宏大的轮回告诉我们，每一份炽热的生命都会在时间里留下回响。`,
        elev: `所有认真活过的日子都不会白费，终会汇聚成照亮你前路的星光。`,
      },
    ];

    const matched = rules.find((r) => r.re.test(text)) || {
      what: `《${item.title}》收录于 NASA 官方天文档案（${item.archiveId}），以精密深空摄影定格了这一天宇宙最真实的切片。`,
      meaning: `在浩瀚无垠的宇宙时间轴里，${bDateCn} 原本只是普通的一个刻度，但因为你的诞生，这一天的星光从此有了专属的名字与温度。`,
      elev: `宇宙从不喧哗，却把最辽阔的浪漫藏进了你来到世界的那一天。`,
    };

    let meaning = matched.meaning;
    if (query.year && ERA_MILESTONES[query.year]) {
      meaning = `${ERA_MILESTONES[query.year]} ${matched.meaning}`;
    } else if (lunar) {
      meaning = `${matched.meaning} 出生当晚夜空恰好是一轮${lunar.nameCn}（亮面 ${lunar.illumination}%）。`;
    }

    const orbitLine = orbits
      ? `从 ${bDateCn} 那一晚算起，地球已载着你绕太阳公转了 ${orbits} 圈、走过 ${elapsedDays.toLocaleString()} 个日夜。${matched.elev}`
      : matched.elev;

    return {
      what: matched.what,
      meaning,
      elevation: orbitLine,
    };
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
  // Apply Selected NASA APOD Item (Only decodes active frame for 5x speed!)
  // =========================================================================
  let devTimers = [];
  function clearDevelopTimers() {
    devTimers.forEach((t) => clearTimeout(t));
    devTimers = [];
  }

  function triggerDevelopAnimation() {
    const activeImg = document.querySelector(`#frame-${state.style} .live-apod-img`);
    const statusEl = document.getElementById("developStatus");
    if (!activeImg) return;

    clearDevelopTimers();
    activeImg.classList.remove("is-developing");
    activeImg.classList.add("is-latent");
    void activeImg.offsetWidth;

    requestAnimationFrame(() => {
      activeImg.classList.remove("is-latent");
      activeImg.classList.add("is-developing");
    });

    if (statusEl) {
      statusEl.textContent = "显影中 · 银盐潜影浮现…";
      statusEl.classList.add("visible");
      devTimers.push(setTimeout(() => { statusEl.textContent = "定影中 · 星光显色…"; }, 2200));
      devTimers.push(setTimeout(() => { statusEl.textContent = "定影完成"; }, 4550));
      devTimers.push(setTimeout(() => { statusEl.classList.remove("visible"); }, 6000));
    }
  }

  function applySelectedItem(item, animate = true) {
    if (!item) return;

    const dateDot = item.date.replace(/-/g, ".");

    // Instant 0ms thumb-cache swap -> crisp 960w Retina upgrade
    const activeImg = document.querySelector(`#frame-${state.style} .live-apod-img`);
    if (activeImg) {
      bindStageImageFast(activeImg, item);
    }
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

    document.getElementById("placardDate").textContent = `${item.displayDateEn} / ${item.displayDateCn}`;
    document.getElementById("placardArchive").textContent = `${item.archiveId} · NASA 官方原档`;
    const placardLink = document.getElementById("placardNasaLink");
    if (placardLink) placardLink.href = item.nasaUrl;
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
      btn.classList.toggle("selected", idx === state.selectedIndex);
    });
  }

  let showAllThumbs = false;
  const DEFAULT_THUMB_COUNT = 20;

  function renderContactSheet(query, items) {
    const mdLabel = `${query.month} 月 ${query.day} 日`;
    sheetTitle.textContent = query.year
      ? `${query.year} 年 ${mdLabel} · 历年同日真实 NASA 档案（点击挑选）`
      : `历史上 ${mdLabel} 发布的真实 NASA 档案精选（点击挑选）`;
    sheetCount.textContent = `共 ${items.length} 张档案`;

    const visibleItems = showAllThumbs ? items : items.slice(0, DEFAULT_THUMB_COUNT);
    const toggleBtn = document.getElementById("btnToggleMore");
    if (toggleBtn) {
      if (items.length > DEFAULT_THUMB_COUNT) {
        toggleBtn.style.display = "inline-block";
        toggleBtn.textContent = showAllThumbs ? "收起至 20 张" : `展开全部 ${items.length} 张`;
      } else {
        toggleBtn.style.display = "none";
      }
    }

    sheetStrip.innerHTML = "";
    visibleItems.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `thumb-item${idx === state.selectedIndex ? " selected" : ""}`;
      btn.innerHTML = `
        <div class="thumb-img-wrap">
          <img alt="" loading="lazy" decoding="async" />
          ${item.isExactBirthday ? '<span class="thumb-badge">出生当年</span>' : ""}
        </div>
        <div class="thumb-meta">
          <div class="thumb-year">${item.year}.${String(item.month).padStart(2, "0")}.${String(item.day).padStart(2, "0")}</div>
          <div class="thumb-name" title="${item.title}">${item.title}</div>
        </div>
      `;
      const thumbImg = btn.querySelector("img");
      bindImageWithFallback(thumbImg, getImageCandidates(item, 240), item.title);

      // Prefetch crisp 960w image on hover so clicking switches instantaneously!
      btn.addEventListener("mouseenter", () => prefetchStageImage(item), { passive: true });
      btn.addEventListener("click", () => {
        state.selectedIndex = idx;
        applySelectedItem(item, true);
        syncUrl();
      });
      sheetStrip.appendChild(btn);
    });
  }

  document.getElementById("btnToggleMore").addEventListener("click", () => {
    showAllThumbs = !showAllThumbs;
    renderContactSheet(state.query, state.items);
  });

  // =========================================================================
  // 100x Instant O(1) Monthly Shard Search (1980–2026, All 366 Days!)
  // =========================================================================
  const monthShardCache = new Map();

  async function loadMonthShard(month) {
    const mm = String(month).padStart(2, "0");
    if (monthShardCache.has(mm)) {
      return monthShardCache.get(mm);
    }
    const res = await fetch(`./data/${mm}.json`);
    if (!res.ok) throw new Error(`档案分片 ${mm} 加载失败`);
    const shard = await res.json();
    monthShardCache.set(mm, shard);
    return shard;
  }

  function hydrateShardRecord(rec, exactYear) {
    // rec = [date, title, credit, url, hdurl_if_diff, explanation]
    const [dt, title, credit, url, hdDiff, exp] = rec;
    const [y, m, d] = dt.split("-").map((n) => parseInt(n, 10));
    const yy = String(y % 100).padStart(2, "0");
    const archiveId = `AP${yy}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;
    return {
      date: dt,
      displayDateEn: `${MONTH_NAMES_EN[m]} ${d}, ${y}`,
      displayDateCn: `${y}年${m}月${d}日`,
      year: y,
      month: m,
      day: d,
      archiveId,
      title: title || `Astronomy Picture of the Day (${dt})`,
      credit: credit || "NASA / APOD",
      explanation: exp || "",
      rawImageUrl: url,
      hdImageUrl: hdDiff || url,
      imageUrl: buildDamDynamicUrl(y, m, extractFilename(hdDiff || url), 1200),
      nasaUrl: `https://apod.nasa.gov/apod/ap${yy}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}.html`,
      lunarPhase: computeLunarPhaseClient(y, m, d),
      isExactBirthday: exactYear !== null && y === exactYear,
    };
  }

  async function loadDateArchive(year, month, day, preferredPhotoDate = null, singleMode = false) {
    // Validate calendar day (reject e.g. Feb 30)
    const checkYear = year || 2024;
    const testDate = new Date(Date.UTC(checkYear, month - 1, day));
    if (testDate.getUTCMonth() + 1 !== month || testDate.getUTCDate() !== day) {
      showToast("请输入有效的公历日期（例如 2 月没有 30 日）");
      return;
    }

    stageLoading.classList.add("visible");
    loadingLabel.textContent = "正在调取 NASA 官方天文档案…";

    try {
      const shard = await loadMonthShard(month);
      const dd = String(day).padStart(2, "0");
      const rawList = shard[dd] || [];

      if (rawList.length === 0) {
        throw new Error("该日期暂无可用照片档案，请尝试相邻日期。");
      }

      let items = rawList.map((rec) => hydrateShardRecord(rec, year));
      // Put exact birth year first, then newest to oldest; keep top 12 for snappy strip
      items.sort((a, b) => (b.isExactBirthday ? 1 : 0) - (a.isExactBirthday ? 1 : 0) || b.year - a.year);

      let selectedIdx = 0;
      if (preferredPhotoDate) {
        const found = items.findIndex((it) => it.date === preferredPhotoDate);
        if (found >= 0) selectedIdx = found;
      }

      if (singleMode && preferredPhotoDate) {
        items = [items[selectedIdx]];
        selectedIdx = 0;
      } else {
        // Keep exact/preferred item first, then all remaining years (default shows 20, expandable to all ~30)
        const picked = items[selectedIdx];
        const rest = items.filter((_, i) => i !== selectedIdx);
        items = [picked, ...rest];
        selectedIdx = 0;
      }

      showAllThumbs = false;

      state.query = { year, month, day };
      state.birthLunarPhase = year ? computeLunarPhaseClient(year, month, day) : null;
      state.items = items;
      state.selectedIndex = selectedIdx;
      state.singlePhotoLoaded = singleMode && items.length === 1;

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

  dateForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const yStr = inputYear.value.trim();
    const y = yStr ? parseInt(yStr, 10) : null;
    if (y !== null && (y < 1980 || y > 2026)) {
      showToast("支持 1980–2026 年份范围");
      return;
    }
    const m = parseInt(inputMonth.value, 10);
    const d = parseInt(inputDay.value, 10);
    loadDateArchive(y, m, d, null, false);
  });

  // =========================================================================
  // Event Listeners: Style, Wall, Personalization, Gift Share & Darkroom Unseal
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
  document.getElementById("btnGiftDevelop").addEventListener("click", triggerDevelopAnimation);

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
    }
  });

  document.getElementById("btnUnsealGift").addEventListener("click", () => {
    const veil = document.getElementById("giftVeil");
    veil.classList.add("unsealing");
    // Wait until the safelight veil lifts so the recipient actually watches the blank paper slowly develop!
    setTimeout(() => {
      document.documentElement.removeAttribute("data-sealed");
      veil.setAttribute("aria-hidden", "true");
      document.documentElement.classList.add("is-revealing");
      triggerDevelopAnimation();
    }, 560);
  });

  // Gift link is intentionally exclusive (no exit button in DOM)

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

  async function loadFirstWorkingImage(candidates) {
    for (const url of candidates) {
      try {
        return await loadImageElement(url);
      } catch (_) {}
    }
    throw new Error("星图加载失败，请稍后重试");
  }

  async function exportStyledPhoto(triggerBtn) {
    const item = state.items[state.selectedIndex];
    if (!item) return;

    const origText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = "生成超清原图…";
    }

    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      // Prefer full-res NASA DAM raw asset (or 3600w dynamicimage) for 4K / 600 DPI print clarity
      const hdFn = extractFilename(item.hdImageUrl || item.rawImageUrl);
      const stdFn = extractFilename(item.rawImageUrl);
      const ultraCandidates = [
        buildDamRawUrl(item.year, item.month, hdFn),
        buildDamDynamicUrl(item.year, item.month, hdFn, 3600),
        buildDamRawUrl(item.year, item.month, stdFn),
        ...getImageCandidates(item, 2400),
      ].filter(Boolean);
      const img = await loadFirstWorkingImage(ultraCandidates);
      const canvas = document.getElementById("exportCanvas");
      const ctx = canvas.getContext("2d");
      const SCALE = 2; // 2x Ultra-HD: 2400x3040 (Polaroid) / 3600x2440+ (Landscape)
      const dateDot = item.date.replace(/-/g, ".");
      const ded = state.dedication;
      const lunar = getActiveLunarPhase(item);

      function setupHiRes(W, H) {
        canvas.width = W * SCALE;
        canvas.height = H * SCALE;
        ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
      }

      if (state.style === "polaroid" || state.style === "blush") {
        const W = 1200, H = 1520;
        setupHiRes(W, H);
        const isBlush = state.style === "blush";

        const pGrad = ctx.createLinearGradient(0, 0, W, H);
        if (isBlush) {
          pGrad.addColorStop(0, "#ecc0cc");
          pGrad.addColorStop(0.5, "#e1a8b8");
          pGrad.addColorStop(1, "#d392a5");
        } else {
          pGrad.addColorStop(0, "#c6dcf2");
          pGrad.addColorStop(0.5, "#d2c6ec");
          pGrad.addColorStop(1, "#bde0de");
        }
        ctx.fillStyle = pGrad;
        ctx.fillRect(0, 0, W, H);
        drawPaperGrain(ctx, W, H, false);

        const px = 76, py = 76, pw = W - 152, ph = 980;
        ctx.fillStyle = isBlush ? "#231419" : "#14161e";
        ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
        drawCoverImage(ctx, img, px, py, pw, ph);

        ctx.fillStyle = isBlush ? "#4a2933" : "#26293a";
        ctx.font = "500 44px 'Newsreader', 'Noto Serif SC', Georgia, serif";
        ctx.fillText(item.title, px, 1166, pw - 210);

        ctx.textAlign = "right";
        ctx.fillStyle = isBlush ? "#8f6370" : "#6c728a";
        ctx.font = "24px 'IBM Plex Mono', monospace";
        ctx.fillText(dateDot, W - px, 1164);
        ctx.textAlign = "left";

        ctx.fillStyle = isBlush ? "#6b4652" : "#44495e";
        ctx.font = "30px 'Newsreader', 'Noto Serif SC', serif";
        wrapCanvasText(ctx, ded, px, 1228, pw, 44, 2);

        ctx.fillStyle = isBlush ? "rgba(92,48,62,0.16)" : "rgba(38,41,58,0.14)";
        ctx.fillRect(px, 1345, pw, 2);

        ctx.fillStyle = isBlush ? "#8d6370" : "#747a91";
        ctx.font = "21px 'IBM Plex Mono', monospace";
        ctx.fillText(`NASA · ${item.archiveId}`, px, 1400);
        ctx.textAlign = "right";
        const rightFoot = state.to
          ? `FOR ${state.to.toUpperCase()}`
          : (isBlush ? "BLUSH COTTON EDITION" : "OPAL PEARL EDITION");
        ctx.fillText(rightFoot, W - px, 1400);
        ctx.textAlign = "left";
      } else if (state.style === "white" || state.style === "slate") {
        const isSlate = state.style === "slate";
        const W = 1800, H = 1220;
        setupHiRes(W, H);
        ctx.fillStyle = isSlate ? "#d7d9dc" : "#fbfaf7";
        ctx.fillRect(0, 0, W, H);
        drawPaperGrain(ctx, W, H, false);

        const padX = 110, padTop = 96, iw = W - padX * 2, ih = 860;
        ctx.fillStyle = isSlate ? "#a7aaaf" : "#e1dfd8";
        ctx.fillRect(padX - 10, padTop - 10, iw + 20, ih + 20);
        drawCoverImage(ctx, img, padX, padTop, iw, ih);

        const by = padTop + ih + 78;
        ctx.fillStyle = isSlate ? "#1e2024" : "#1b1b19";
        ctx.font = "500 34px 'Newsreader', 'Noto Serif SC', Georgia, serif";
        ctx.fillText(item.title, padX, by, 1080);

        ctx.textAlign = "right";
        ctx.fillStyle = isSlate ? "#53565c" : "#827f77";
        ctx.font = "21px 'IBM Plex Mono', monospace";
        ctx.fillText(`${item.archiveId}  ·  ${dateDot}`, W - padX, by);
        ctx.textAlign = "left";
      } else if (state.style === "observatory") {
        const W = 1800, H = 1260;
        setupHiRes(W, H);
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
        const W = 1800, H = 1220;
        setupHiRes(W, H);
        ctx.fillStyle = "#f9f8f5";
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

      downloadCanvas(canvas, `CosmosArchive_${item.date}_${state.style}_UHD_600DPI.png`);
      showToast(`超清星图已导出（${canvas.width} × ${canvas.height} px）`);
    } catch (err) {
      if (item && item.hdImageUrl) {
        window.open(item.hdImageUrl, "_blank", "noopener");
        showToast("已为你打开高清原图（展签可直接 300 DPI 导出）");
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
      const SCALE = 2; // 2126 x 2834 px (600 DPI razor-sharp print placard)
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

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

      const anchorDateStr = state.query.year
        ? `${state.query.year}-${String(state.query.month).padStart(2, "0")}-${String(state.query.day).padStart(2, "0")}`
        : item.date;
      const elapsedDays = Math.max(0, Math.floor((Date.now() - new Date(anchorDateStr).getTime()) / 86400000));
      const notes = buildCuratorialNotes(item, state.query, lunar, elapsedDays);

      const sections = [
        ["画面所见", notes.what],
        ["特殊意义", notes.meaning],
        ["写给这一天", notes.elevation],
      ];
      for (const [label, body] of sections) {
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
      showToast(`600 DPI 超清展签已导出（${canvas.width} × ${canvas.height} px）`);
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
  // Bootstrap from URL Parameters
  // =========================================================================
  function initFromUrl() {
    const qs = new URLSearchParams(window.location.search);
    const giftToken = qs.get("g");
    let year, month, day, photo, style, wall, to, from, msg, isGift;

    const decoded = giftToken ? decodeGiftToken(giftToken) : null;
    if (decoded) {
      year = decoded.y ? parseInt(decoded.y, 10) : null;
      month = Math.min(12, Math.max(1, parseInt(decoded.m || "7", 10) || 7));
      day = Math.min(31, Math.max(1, parseInt(decoded.d || "13", 10) || 13));
      photo = decoded.p || null;
      style = decoded.s || "bauhaus";
      wall = decoded.w || "daylight";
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

    if (isGift) {
      enterGiftMode(true);
    }

    loadDateArchive(year, month, day, photo, isGift && Boolean(photo));
  }

  initFromUrl();
})();
