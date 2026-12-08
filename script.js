(() => {
  const FRAME_COUNT = 238;
  const SMOOTHING_SPEED = 10;
  const FRAME_PATH = (index) =>
    `frames/ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;

  const canvas = document.getElementById("scroll-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const panels = Array.from(document.querySelectorAll(".panel"));
  const storySections = Array.from(document.querySelectorAll(".story-section"));
  const navDots = Array.from(document.querySelectorAll(".progress-nav a"));

  const frames = new Array(FRAME_COUNT);
  const loaded = new Array(FRAME_COUNT).fill(false);

  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnFrame = -1;
  let needsRedraw = true;
  let lastTimestamp = performance.now();

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(window.innerWidth * dpr);
    const height = Math.round(window.innerHeight * dpr);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      needsRedraw = true;
    }
  }

  function getScrollProgress() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return 0;
    return clamp(window.scrollY / maxScroll, 0, 1);
  }

  function updateStory() {
    targetProgress = getScrollProgress();
    const activeIndex = Math.min(
      panels.length - 1,
      Math.floor(window.scrollY / Math.max(storySections[0]?.offsetHeight || window.innerHeight, 1))
    );
    panels.forEach((panel, index) => {
      const active = index === activeIndex;
      panel.classList.toggle("is-active", active);
      panel.setAttribute("aria-hidden", String(!active));
    });
    navDots.forEach((dot, index) => {
      if (index === activeIndex) dot.setAttribute("aria-current", "step");
      else dot.removeAttribute("aria-current");
      dot.classList.toggle("is-active", index === activeIndex);
    });
  }

  function findNearestLoadedFrame(targetIndex) {
    if (loaded[targetIndex]) return targetIndex;
    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      const prev = targetIndex - offset;
      if (prev >= 0 && loaded[prev]) return prev;
      const next = targetIndex + offset;
      if (next < FRAME_COUNT && loaded[next]) return next;
    }
    return -1;
  }

  function drawFrame(index) {
    const readyIndex = findNearestLoadedFrame(index);
    if (readyIndex === -1) return false;

    const img = frames[readyIndex];
    if (!img || !img.naturalWidth || !img.naturalHeight) return false;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const scale = Math.max(cw / iw, ch / ih);
    const drawWidth = iw * scale;
    const drawHeight = ih * scale;
    const offsetX = (cw - drawWidth) * 0.5;
    const offsetY = (ch - drawHeight) * 0.5;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
    lastDrawnFrame = readyIndex;
    return true;
  }

  function preloadFrames() {
    const loadFrame = (index) => {
      const img = new Image();
      img.decoding = "async";
      img.src = FRAME_PATH(index);
      frames[index] = img;

      const markReady = () => {
        loaded[index] = true;
        if (index === 0 && lastDrawnFrame === -1) {
          needsRedraw = true;
        }
      };

      img.addEventListener("load", () => {
        if (typeof img.decode === "function") {
          img.decode().then(markReady, markReady);
        } else {
          markReady();
        }
      });
    };

    // Load the first frame immediately, then key intervals, then remaining frames.
    loadFrame(0);
    const seen = new Set([0]);
    const priorityOrder = [];
    for (let step = 8; step >= 1; step = Math.floor(step / 2)) {
      for (let i = step; i < FRAME_COUNT; i += step) {
        if (!seen.has(i)) {
          seen.add(i);
          priorityOrder.push(i);
        }
      }
      if (step === 1) break;
    }
    for (const index of priorityOrder) {
      loadFrame(index);
    }
  }

  function tick(now) {
    const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;

    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) < 0.00005) {
      if (currentProgress !== targetProgress) {
        currentProgress = targetProgress;
        needsRedraw = true;
      }
    } else {
      const factor = 1 - Math.exp(-SMOOTHING_SPEED * dt);
      currentProgress += diff * factor;
      needsRedraw = true;
    }

    const frameIndex = clamp(
      Math.round(currentProgress * (FRAME_COUNT - 1)),
      0,
      FRAME_COUNT - 1
    );

    if (needsRedraw || frameIndex !== lastDrawnFrame) {
      if (drawFrame(frameIndex)) {
        needsRedraw = false;
      }
    }

    requestAnimationFrame(tick);
  }

  window.addEventListener(
    "scroll",
    updateStory,
    { passive: true }
  );

  window.addEventListener("resize", resizeCanvas, { passive: true });

  resizeCanvas();
  updateStory();
  currentProgress = targetProgress;
  preloadFrames();
  requestAnimationFrame(tick);
})();
