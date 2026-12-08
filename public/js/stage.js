// ============================================================================
// Deep Stage Module: Spring-Damped 3D Physics (Desktop Mouse + Mobile Touch)
// & 4.6s Darkroom Liquid-Wave Silver-Gelatin Film Developing Controller
// ============================================================================

export function createStageController({ rigScene, rigObject, wallShadow, developStatusEl, getActiveStyle }) {
  const physics = {
    targetRx: 0,
    targetRy: 0,
    curRx: 0,
    curRy: 0,
    glareX: 50,
    glareY: 50,
    active: false,
    rafId: null,
  };

  function startLoop() {
    if (physics.rafId === null) {
      physics.rafId = requestAnimationFrame(stepPhysics);
    }
  }

  function stepPhysics() {
    const ease = 0.085;
    physics.curRx += (physics.targetRx - physics.curRx) * ease;
    physics.curRy += (physics.targetRy - physics.curRy) * ease;

    rigObject.style.transform = `rotateX(${physics.curRx.toFixed(3)}deg) rotateY(${physics.curRy.toFixed(3)}deg)`;

    const sx = (-physics.curRy * 2.4).toFixed(2);
    const sy = (22 + physics.curRx * 2.2).toFixed(2);
    wallShadow.style.transform = `translate3d(${sx}px, ${sy}px, -36px) scale(0.96)`;

    const style = getActiveStyle();
    const activeSheen = document.querySelector(`#frame-${style} .museum-glass-sheen`);
    if (activeSheen) {
      activeSheen.style.opacity = physics.active ? "1" : "0";
      activeSheen.style.backgroundPosition = `${(100 - physics.glareX).toFixed(1)}% ${(100 - physics.glareY).toFixed(1)}%`;
    }

    const settled =
      !physics.active &&
      Math.abs(physics.targetRx - physics.curRx) < 0.004 &&
      Math.abs(physics.targetRy - physics.curRy) < 0.004;

    if (settled) {
      physics.curRx = 0;
      physics.curRy = 0;
      rigObject.style.transform = "rotateX(0deg) rotateY(0deg)";
      wallShadow.style.transform = "translate3d(0px, 22px, -36px) scale(0.96)";
      physics.rafId = null;
    } else {
      physics.rafId = requestAnimationFrame(stepPhysics);
    }
  }

  function applyPointerPoint(clientX, clientY) {
    const rect = rigScene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    physics.targetRy = (nx - 0.5) * 11;
    physics.targetRx = (0.5 - ny) * 9;
    physics.glareX = nx * 100;
    physics.glareY = ny * 100;
    physics.active = true;
    startLoop();
  }

  function resetTilt() {
    physics.targetRx = 0;
    physics.targetRy = 0;
    physics.active = false;
    startLoop();
  }

  // Desktop mouse
  rigScene.addEventListener("mousemove", (e) => applyPointerPoint(e.clientX, e.clientY));
  rigScene.addEventListener("mouseleave", resetTilt);

  // Mobile touch (passive so vertical scrolling remains buttery smooth!)
  rigScene.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches && e.touches.length === 1) {
        applyPointerPoint(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );
  rigScene.addEventListener("touchend", resetTilt, { passive: true });
  rigScene.addEventListener("touchcancel", resetTilt, { passive: true });

  // 4.6s Analog Darkroom Film Developing + Subtle Developer Liquid Meniscus Sweep
  let devTimers = [];
  function clearDevelopTimers() {
    devTimers.forEach((t) => clearTimeout(t));
    devTimers = [];
  }

  function setAllLatent(isLatent) {
    document.querySelectorAll(".live-apod-img").forEach((img) => {
      img.classList.remove("is-developing");
      img.classList.toggle("is-latent", isLatent);
    });
  }

  function triggerDevelop() {
    const style = getActiveStyle();
    const activeFrame = document.getElementById(`frame-${style}`);
    const activeImg = activeFrame ? activeFrame.querySelector(".live-apod-img") : null;
    if (!activeImg) return;

    clearDevelopTimers();
    activeImg.classList.remove("is-developing");
    activeImg.classList.add("is-latent");
    if (activeFrame) activeFrame.classList.remove("is-liquid-sweeping");
    void activeImg.offsetWidth;

    requestAnimationFrame(() => {
      activeImg.classList.remove("is-latent");
      activeImg.classList.add("is-developing");
      if (activeFrame) activeFrame.classList.add("is-liquid-sweeping");
    });

    if (developStatusEl) {
      developStatusEl.textContent = "显影中 · 银盐潜影浮现…";
      developStatusEl.classList.add("visible");
      devTimers.push(setTimeout(() => { developStatusEl.textContent = "定影中 · 星光显色…"; }, 2200));
      devTimers.push(setTimeout(() => { developStatusEl.textContent = "定影完成"; }, 4550));
      devTimers.push(setTimeout(() => {
        developStatusEl.classList.remove("visible");
        if (activeFrame) activeFrame.classList.remove("is-liquid-sweeping");
      }, 6000));
    }
  }

  return {
    triggerDevelop,
    setAllLatent,
  };
}
