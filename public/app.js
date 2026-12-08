(() => {
  const state = {
    style: "bauhaus",
    items: [],
    selectedIndex: 0,
    dedication: "The Universe On Your Birthday.",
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
  const dedicationInput = document.getElementById("dedicationInput");
  const rigScene = document.getElementById("rigScene");
  const rigObject = document.getElementById("rigObject");
  const wallShadow = document.getElementById("wallShadow");

  // Populate Month & Day selects
  for (let m = 1; m <= 12; m++) {
    const opt = document.createElement("option");
    opt.value = String(m);
    opt.textContent = `${String(m).padStart(2, "0")} 月`;
    if (m === 7) opt.selected = true;
    inputMonth.appendChild(opt);
  }
  for (let d = 1; d <= 31; d++) {
    const opt = document.createElement("option");
    opt.value = String(d);
    opt.textContent = `${String(d).padStart(2, "0")} 日`;
    if (d === 13) opt.selected = true;
    inputDay.appendChild(opt);
  }

  // =========================================================================
  // Restrained, Museum-Grade Spring-Damped 3D Physics & Decoupled Wall Shadow
  // =========================================================================
  const physics = {
    targetRx: 0,
    targetRy: 0,
    curRx: 0,
    curRy: 0,
    glareX: 50,
    glareY: 50,
    hovering: false,
  };

  rigScene.addEventListener("mousemove", (e) => {
    const rect = rigScene.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;   // 0..1
    const ny = (e.clientY - rect.top) / rect.height;   // 0..1
    // Restrained ±5.5 deg max tilt — feels like a heavy physical gallery frame, not plastic
    physics.targetRy = (nx - 0.5) * 11;
    physics.targetRx = (0.5 - ny) * 9;
    physics.glareX = nx * 100;
    physics.glareY = ny * 100;
    physics.hovering = true;
  });

  rigScene.addEventListener("mouseleave", () => {
    physics.targetRx = 0;
    physics.targetRy = 0;
    physics.hovering = false;
  });

  function animatePhysics() {
    const ease = 0.085;
    physics.curRx += (physics.targetRx - physics.curRx) * ease;
    physics.curRy += (physics.targetRy - physics.curRy) * ease;

    rigObject.style.transform = `rotateX(${physics.curRx.toFixed(3)}deg) rotateY(${physics.curRy.toFixed(3)}deg)`;

    // Decoupled wall cast shadow shifts opposite to the frame angle
    const sx = (-physics.curRy * 2.4).toFixed(2);
    const sy = (22 + physics.curRx * 2.2).toFixed(2);
    wallShadow.style.transform = `translate3d(${sx}px, ${sy}px, -36px) scale(0.96)`;

    // Whisper-soft anti-reflective museum glass sheen
    const activeSheen = document.querySelector(`#frame-${state.style} .museum-glass-sheen`);
    if (activeSheen) {
      activeSheen.style.opacity = physics.hovering ? "1" : "0";
      activeSheen.style.backgroundPosition = `${(100 - physics.glareX).toFixed(1)}% ${(100 - physics.glareY).toFixed(1)}%`;
    }

    requestAnimationFrame(animatePhysics);
  }
  requestAnimationFrame(animatePhysics);

  // =========================================================================
  // Astronomical Lunar Phase SVG Renderer
  // =========================================================================
  function renderLunarSvg(phase) {
    const svg = document.getElementById("lunarSvg");
    if (!phase) {
      svg.innerHTML = "";
      return;
    }
    const f = phase.fraction; // 0 = New, 0.25 = First Q, 0.5 = Full, 0.75 = Last Q
    const r = 15;
    const cx = 18;
    const cy = 18;
    const waxing = f <= 0.5;
    const k = Math.cos(2 * Math.PI * f); // 1 at new, 0 at quarter, -1 at full
    const rx = Math.abs(k) * r;

    // Dark base disc + illuminated hemisphere + elliptical terminator
    const sweepOuter = waxing ? 1 : 0;
    const sweepInner = (waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0));

    let litPath = "";
    if (phase.illumination >= 98) {
      litPath = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e8dfc8" />`;
    } else if (phase.illumination <= 2) {
      litPath = "";
    } else {
      litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 ${sweepOuter} ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z" fill="#e8dfc8" />`;
    }

    svg.innerHTML = `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#222326" stroke="rgba(24,24,23,0.28)" stroke-width="1" />
      ${litPath}
    `;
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

    const lunarShort = item.lunarPhase
      ? `${item.lunarPhase.nameCn} (${item.lunarPhase.illumination}%)`
      : "—";
    document.querySelectorAll(".live-lunar-short").forEach((el) => { el.textContent = lunarShort; });

    document.getElementById("stageArchiveCode").textContent =
      `NASA ARCHIVE · ${item.archiveId} · ${item.displayDateEn.toUpperCase()}`;
    const srcLink = document.getElementById("nasaSourceLink");
    srcLink.href = item.nasaUrl;

    // Placard fields
    document.getElementById("placardDate").textContent = `${item.displayDateEn} / ${item.displayDateCn}`;
    document.getElementById("placardArchive").textContent = `${item.archiveId} · Official NASA APOD`;
    document.getElementById("placardExplanation").textContent =
      item.explanation || "Official NASA Astronomy Picture of the Day archival photograph.";

    renderLunarSvg(item.lunarPhase);
    const yearsAgo = Math.max(0, ((Date.now() - new Date(item.date).getTime()) / (365.25 * 86400 * 1000))).toFixed(1);
    document.getElementById("placardLunarText").innerHTML = item.lunarPhase
      ? `当日月相：<strong>${item.lunarPhase.nameCn}</strong>（${item.lunarPhase.nameEn} · 亮面 ${item.lunarPhase.illumination}%）<br/>那一天抵达地球的星光，至今已继续穿越宇宙约 <strong>${yearsAgo}</strong> 年。`
      : "";

    // Update contact sheet highlight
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
      });
      sheetStrip.appendChild(btn);
    });
  }

  // =========================================================================
  // Live NASA Backend Fetch
  // =========================================================================
  async function loadDateArchive(year, month, day) {
    stageLoading.classList.add("visible");
    loadingLabel.textContent = year
      ? `正在从 NASA 官方档案库并行检索 ${year} 年 ${month} 月 ${day} 日及同日历年真实星图…`
      : `正在从 NASA 官方档案库并行检索历年 ${month} 月 ${day} 日真实星图…`;
    sheetCount.textContent = "检索中…";

    try {
      const params = new URLSearchParams({ month: String(month), day: String(day) });
      if (year) params.set("year", String(year));

      const res = await fetch(`/api/apod?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.items || data.items.length === 0) {
        throw new Error(data.error || "该日期暂无可用 NASA 照片，请尝试相邻日期。");
      }

      state.items = data.items;
      state.selectedIndex = 0;
      renderContactSheet(data.query, data.items);
      applySelectedItem(data.items[0], true);
    } catch (err) {
      sheetCount.textContent = err.message;
      alert(err.message);
    } finally {
      stageLoading.classList.remove("visible");
    }
  }

  dateForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const y = inputYear.value.trim();
    const m = parseInt(inputMonth.value, 10);
    const d = parseInt(inputDay.value, 10);
    loadDateArchive(y ? parseInt(y, 10) : null, m, d);
  });

  // =========================================================================
  // Style Switcher, Wall Lighting, Dedication Sync
  // =========================================================================
  document.querySelectorAll(".style-row").forEach((row) => {
    row.addEventListener("click", () => {
      const s = row.dataset.style;
      state.style = s;
      document.querySelectorAll(".style-row").forEach((r) => r.classList.toggle("active", r === row));
      document.querySelectorAll(".frame-shell").forEach((f) => f.classList.toggle("active", f.id === `frame-${s}`));
    });
  });

  document.querySelectorAll(".wall-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const w = btn.dataset.wall;
      document.documentElement.setAttribute("data-wall", w);
      document.querySelectorAll(".wall-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  dedicationInput.addEventListener("input", () => {
    state.dedication = dedicationInput.value.trim() || "The Universe On Your Birthday.";
    document.querySelectorAll(".live-dedication").forEach((el) => { el.textContent = state.dedication; });
  });

  document.getElementById("btnDevelop").addEventListener("click", triggerDevelopAnimation);

  // =========================================================================
  // 300 DPI Print-Ready Canvas Exporters (Zero CORS via /api/image proxy)
  // =========================================================================
  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function downloadCanvas(canvas, filename) {
    const a = document.createElement("a");
    a.download = filename;
    a.href = canvas.toDataURL("image/png");
    a.click();
  }

  function wrapCanvasText(ctx, text, x, y, maxW, lineH) {
    const words = text.split(/\s+/);
    let line = "";
    let curY = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, curY);
        curY += lineH;
        line = w;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
      curY += lineH;
    }
    return curY;
  }

  // Export 1: Styled 300 DPI Print Photo
  document.getElementById("btnExportPhoto").addEventListener("click", async () => {
    const item = state.items[state.selectedIndex];
    if (!item) return;

    const canvas = document.getElementById("exportCanvas");
    const ctx = canvas.getContext("2d");
    const img = await loadImageElement(item.imageUrl);
    const dateDot = item.date.replace(/-/g, ".");
    const ded = state.dedication;

    if (state.style === "polaroid" || state.style === "carbon") {
      const W = 1200, H = 1520;
      canvas.width = W; canvas.height = H;
      const isCarbon = state.style === "carbon";

      ctx.fillStyle = isCarbon ? "#16171a" : "#f6f4ee";
      ctx.fillRect(0, 0, W, H);

      const px = 76, py = 76, pw = W - 152, ph = 980;
      ctx.fillStyle = "#08090c";
      ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);

      const scale = Math.max(pw / img.naturalWidth, ph / img.naturalHeight);
      const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      ctx.save();
      ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
      ctx.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
      ctx.restore();

      ctx.fillStyle = isCarbon ? "#f0eee9" : "#1f1d1a";
      ctx.font = "italic 600 50px 'Cormorant Garamond', Georgia, serif";
      ctx.fillText(item.title, px, 1170, pw - 190);

      ctx.textAlign = "right";
      ctx.fillStyle = isCarbon ? "#7c7a74" : "#8c8478";
      ctx.font = "26px 'IBM Plex Mono', monospace";
      ctx.fillText(dateDot, W - px, 1168);
      ctx.textAlign = "left";

      ctx.fillStyle = isCarbon ? "#a3a099" : "#57524b";
      ctx.font = "32px 'Cormorant Garamond', 'Noto Serif SC', serif";
      ctx.fillText(ded, px, 1240, pw);

      ctx.fillStyle = isCarbon ? "rgba(255,255,255,0.12)" : "rgba(24,24,23,0.12)";
      ctx.fillRect(px, 1345, pw, 2);

      ctx.fillStyle = isCarbon ? "#6f6d68" : "#9a9389";
      ctx.font = "22px 'IBM Plex Mono', monospace";
      ctx.fillText(`NASA · ${item.archiveId}`, px, 1400);
      ctx.textAlign = "right";
      ctx.fillText(isCarbon ? "SILVER GELATIN ARCHIVE" : "PEARL COTTON EDITION", W - px, 1400);
      ctx.textAlign = "left";
    } else {
      const W = 1800, H = 1200;
      canvas.width = W; canvas.height = H;

      if (state.style === "walnut") {
        ctx.fillStyle = "#f2efe8";
        ctx.fillRect(0, 0, W, H);
        const padX = 110, padTop = 95, iw = W - padX * 2, ih = 835;
        ctx.fillStyle = "#d5cfc3";
        ctx.fillRect(padX - 10, padTop - 10, iw + 20, ih + 20);
        const scale = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
        const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
        ctx.save();
        ctx.beginPath(); ctx.rect(padX, padTop, iw, ih); ctx.clip();
        ctx.drawImage(img, padX + (iw - dw) / 2, padTop + (ih - dh) / 2, dw, dh);
        ctx.restore();

        // Satin Brass Plaque
        const bw = 680, bh = 126, bx = (W - bw) / 2, by = 995;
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
        ctx.font = "700 32px 'Cormorant Garamond', Georgia, serif";
        ctx.fillText(`${item.title}  ·  ${dateDot}`, W / 2, by + 76, bw - 40);
        ctx.font = "italic 22px 'Cormorant Garamond', Georgia, serif";
        ctx.fillText(ded, W / 2, by + 108, bw - 40);
        ctx.textAlign = "left";
      } else {
        // Bauhaus / Observatory Landscape 6-inch Print
        const barH = 152, imgH = H - barH;
        ctx.fillStyle = "#0d0e11";
        ctx.fillRect(0, 0, W, H);
        const scale = Math.max(W / img.naturalWidth, imgH / img.naturalHeight);
        const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, W, imgH); ctx.clip();
        ctx.drawImage(img, (W - dw) / 2, (imgH - dh) / 2, dw, dh);
        ctx.restore();

        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.fillRect(0, imgH, W, 2);

        ctx.fillStyle = "#f3f4f6";
        ctx.font = "600 40px 'Inter', -apple-system, sans-serif";
        ctx.fillText(item.title, 44, imgH + 62, 1260);
        ctx.fillStyle = "#9ca3af";
        ctx.font = "22px 'IBM Plex Mono', monospace";
        ctx.fillText(`${item.archiveId}  ·  ${item.displayDateEn}  ·  ${item.credit}`, 44, imgH + 108, 1300);

        ctx.textAlign = "right";
        ctx.fillStyle = "#e5e7eb";
        ctx.font = "600 30px 'Inter', sans-serif";
        ctx.fillText("NASA · APOD", W - 44, imgH + 64);
        ctx.fillStyle = "#9ca3af";
        ctx.font = "22px 'IBM Plex Mono', monospace";
        ctx.fillText(dateDot, W - 44, imgH + 106);
        ctx.textAlign = "left";
      }
    }

    downloadCanvas(canvas, `CosmosArchive_${item.date}_${state.style}_300DPI.png`);
  });

  // Export 2: 300 DPI Museum Exhibition Placard (90mm x 120mm => 1063 x 1417 px)
  document.getElementById("btnExportPlacard").addEventListener("click", () => {
    const item = state.items[state.selectedIndex];
    if (!item) return;

    const canvas = document.getElementById("exportCanvas");
    const W = 1063, H = 1417;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f8f6f1";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(24,24,23,0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, W - 60, H - 60);

    const m = 72;
    let y = 104;

    ctx.fillStyle = "#4c4a45";
    ctx.font = "21px 'IBM Plex Mono', monospace";
    ctx.fillText("NASA  ·  ASTRONOMY PICTURE OF THE DAY", m, y);
    ctx.textAlign = "right";
    ctx.fillText(item.archiveId, W - m, y);
    ctx.textAlign = "left";

    y += 28;
    ctx.fillStyle = "#181817";
    ctx.fillRect(m, y, W - m * 2, 3);
    y += 66;

    ctx.font = "italic 44px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText("The Universe On Your Birthday.", m, y);
    y += 42;
    ctx.fillStyle = "#6b6860";
    ctx.font = "20px 'IBM Plex Mono', monospace";
    ctx.fillText("DISCOVER THE COSMOS!", m, y);
    y += 38;

    ctx.fillStyle = "rgba(24,24,23,0.16)";
    ctx.fillRect(m, y, W - m * 2, 2);
    y += 74;

    ctx.fillStyle = "#141413";
    ctx.font = "600 56px 'Cormorant Garamond', Georgia, serif";
    y = wrapCanvasText(ctx, item.title, m, y, W - m * 2, 62);
    y += 18;

    const meta = [
      ["DATE", `${item.displayDateEn}  /  ${item.displayDateCn}`],
      ["CREDIT", item.credit],
      ["ARCHIVE", `${item.archiveId}  ·  Official NASA APOD`],
      ["LUNAR PHASE", item.lunarPhase ? `${item.lunarPhase.nameEn} (${item.lunarPhase.illumination}%)` : "—"],
    ];
    meta.forEach(([k, v]) => {
      ctx.fillStyle = "#78746c";
      ctx.font = "19px 'IBM Plex Mono', monospace";
      ctx.fillText(k, m, y);
      ctx.fillStyle = "#1f1e1c";
      ctx.font = "23px 'Inter', sans-serif";
      ctx.fillText(v, m + 195, y, W - m * 2 - 195);
      y += 42;
    });

    y += 16;
    ctx.fillStyle = "rgba(24,24,23,0.16)";
    ctx.fillRect(m, y, W - m * 2, 2);
    y += 48;

    ctx.fillStyle = "#3d3b37";
    ctx.font = "22px 'Inter', sans-serif";
    const exp = (item.explanation || "").slice(0, 560) + ((item.explanation || "").length > 560 ? "…" : "");
    wrapCanvasText(ctx, exp, m, y, W - m * 2, 34);

    const fy = H - 82;
    ctx.fillStyle = "rgba(24,24,23,0.16)";
    ctx.fillRect(m, fy - 34, W - m * 2, 2);
    ctx.fillStyle = "#4c4a45";
    ctx.font = "italic 24px 'Cormorant Garamond', 'Noto Serif SC', serif";
    ctx.fillText(state.dedication, m, fy, W - m * 2 - 160);
    ctx.textAlign = "right";
    ctx.font = "19px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "#6b6860";
    ctx.fillText("EDITION 1 / 1", W - m, fy);
    ctx.textAlign = "left";

    downloadCanvas(canvas, `CosmosArchive_${item.date}_Placard_300DPI.png`);
  });

  // Initial Load: July 13, 2005
  loadDateArchive(2005, 7, 13);
})();
