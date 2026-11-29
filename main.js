(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const NS = "http://www.w3.org/2000/svg";

  /* ---------- shapes ---------- */
  const flowerPath = (() => {
    const pts = [];
    for (let i = 0; i <= 180; i++) {
      const t = (i / 180) * Math.PI * 2;
      const r = 30 + 19 * Math.pow(0.5 + 0.5 * Math.cos(6 * t), 0.6);
      pts.push(`${(r * Math.cos(t)).toFixed(2)},${(r * Math.sin(t)).toFixed(2)}`);
    }
    return `M${pts.join("L")}Z`;
  })();
  $("#flower").setAttribute("d", flowerPath);

  const burst = $(".burst");
  if (burst) {
    const pts = [];
    for (let i = 0; i < 28; i++) {
      const r = i % 2 ? 44 : 58, t = (i / 28) * Math.PI * 2;
      pts.push(`${(r * Math.cos(t)).toFixed(1)},${(r * Math.sin(t)).toFixed(1)}`);
    }
    burst.setAttribute("d", `M${pts.join("L")}Z`);
  }

  /* ---------- extruded 3D flowers ---------- */
  $$(".xflower").forEach((el) => {
    const N = 16, s = parseFloat(getComputedStyle(el).getPropertyValue("--s")) || 200, step = s / 120;
    let html = "";
    for (let i = 0; i < N; i++) {
      const back = N - 1 - i;
      const L = 30 + (i / N) * 30 + (i % 2 ? 6 : 0);
      html += `<svg viewBox="-50 -50 100 100" style="--tx:${(back * step * .55).toFixed(1)}px;--ty:${(back * step).toFixed(1)}px"><use href="#flower" fill="hsl(214 95% ${L}%)" stroke="hsl(205 100% ${L + 18}%)" stroke-width=".8"/></svg>`;
    }
    const rings = ["#2bb7ff", "#7a5cff", "#c02dff", "#ff3ec9", "#ff6ab0", "#a855f7", "#bfeaff"];
    html += `<svg viewBox="-50 -50 100 100" style="--tx:0px;--ty:0px">${rings
      .map((c, k) => `<use href="#flower" fill="${c}" transform="scale(${(1 - k * 0.13).toFixed(2)})"/>`)
      .join("")}<use href="#flower" fill="none" stroke="#bfeaff" stroke-width="2"/></svg>`;
    el.innerHTML = html;
  });

  const hero = $(".hero"), joinBanner = $(".join-banner");
  let geo = { h: joinBanner ? joinBanner.clientHeight : 600 };
  addEventListener("resize", () => { if (joinBanner) geo.h = joinBanner.clientHeight; updateExtrude(true); });

  let heroVisible = true, bannerVisible = false;
  new IntersectionObserver(([e]) => (heroVisible = e.isIntersecting)).observe(hero);
  new IntersectionObserver(([e]) => (bannerVisible = e.isIntersecting)).observe(joinBanner);

  /* ---------- extruded 3D type ---------- */
  const palettes = { blue: [216, 95], pink: [322, 95], gold: [40, 100], purple: [272, 90] };
  const x3d = $$(".x3d").map((el) => ({ el, depth: +el.dataset.depth || 20, pal: palettes[el.dataset.palette] || palettes.blue, visible: true }));
  const xio = new IntersectionObserver((es) => es.forEach((e) => { const o = x3d.find((x) => x.el === e.target); if (o) o.visible = e.isIntersecting; }));
  x3d.forEach((o) => xio.observe(o.el));
  const shadowFor = (o, dx, dy, t = 0) => {
    const fs = parseFloat(getComputedStyle(o.el).fontSize), step = Math.max(1, fs / 95);
    const [h, s] = o.pal, out = [];
    const isLogo = o.el.dataset.logoAnim === "1";
    for (let i = 1; i <= o.depth; i++) {
      const f = i / o.depth, band = Math.floor(i / 2) % 2 ? 9 : 0;
      const _ph = ((t * 0.4 + f * 1.6) % (Math.PI * 2)) / (Math.PI * 2);
      const _tri = _ph < 0.5 ? _ph * 2 : 2 - _ph * 2;
      const hue = isLogo ? 230 + _tri * 100 : h;
      out.push(`${(dx * i * step).toFixed(1)}px ${(dy * i * step).toFixed(1)}px 0 hsl(${hue.toFixed(0)} ${s}% ${(58 - f * 30 + band).toFixed(0)}%)`);
    }
    out.push(`${(dx * o.depth * step).toFixed(1)}px ${(dy * o.depth * step + 10).toFixed(1)}px 30px rgba(0,0,0,.55)`);
    out.push(`0 0 60px hsl(${h} ${s}% 55% / .35)`);
    return out.join(",");
  };
  let mx = 0, my = 0, cmx = 0, cmy = 0;
  let lastDx = null, lastDy = null;
  function updateExtrude(force, t = 0) {
    const dx = +(-cmx * 0.7).toFixed(2), dy = +(1 - cmy * 0.35).toFixed(2);
    const posChanged = dx !== lastDx || dy !== lastDy;
    if (posChanged) { lastDx = dx; lastDy = dy; }
    x3d.forEach((o) => {
      const isLogo = o.el.dataset.logoAnim === "1";
      if (force || (o.visible && (posChanged || isLogo))) {
        o.el.style.textShadow = shadowFor(o, dx, dy, isLogo ? t : 0);
      }
    });
  }
  updateExtrude(true);

  /* ---------- parallax + main loop ---------- */
  const floaters = $$(".fl").map((el) => ({ el, d: +el.dataset.depth || 1 }));
  const core = $("#heroCore");
  const nav = $("#nav");
  if (finePointer && !reduce) {
    addEventListener("pointermove", (e) => {
      mx = (e.clientX / innerWidth) * 2 - 1;
      my = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
  }

  if (!finePointer && !reduce && window.DeviceOrientationEvent) {
    const startGyro = () => {
      addEventListener("deviceorientation", (e) => {
        if (e.gamma === null) return;
        mx = clamp(e.gamma / 25, -1, 1);
        my = clamp((e.beta - 30) / 25, -1, 1);
      }, { passive: true });
    };
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      addEventListener("touchstart", function req() {
        DeviceOrientationEvent.requestPermission().then(s => { if (s === "granted") startGyro(); }).catch(() => {});
        removeEventListener("touchstart", req);
      }, { once: true });
    } else {
      startGyro();
    }
  }

  const loop = (now) => {
    cmx += (mx - cmx) * 0.07;
    cmy += (my - cmy) * 0.07;
    const sy = scrollY;
    nav.classList.toggle("scrolled", sy > 40);
    if (heroVisible) {
      for (const f of floaters) {
        f.el.style.transform = `translate3d(${(cmx * f.d * 24).toFixed(1)}px, ${(cmy * f.d * 24 - sy * f.d * 0.18).toFixed(1)}px, 0)`;
      }
      core.style.transform = `translate3d(${(cmx * -8).toFixed(1)}px, ${(sy * 0.32).toFixed(1)}px, 0)`;
      core.style.opacity = clamp(1 - sy / (geo.h * 0.75), 0, 1);
    }
    updateExtrude(false, now / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  /* ---------- scrapbook board ---------- */
  const board = $("#board");
  let z = 10;
  $$(".drag", board).forEach((el) => {
    el.dataset.r = parseFloat(el.style.getPropertyValue("--r")) || 0;
    let sx, sy, ox, oy, lastX, lastT, vx = 0;
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      el.classList.add("dragging");
      el.style.zIndex = ++z;
      sx = e.clientX; sy = e.clientY;
      ox = parseFloat(el.style.getPropertyValue("--x")) || 0;
      oy = parseFloat(el.style.getPropertyValue("--y")) || 0;
      lastX = e.clientX; lastT = performance.now();
    });
    el.addEventListener("pointermove", (e) => {
      if (!el.classList.contains("dragging")) return;
      const t = performance.now();
      vx = vx * 0.7 + ((e.clientX - lastX) / Math.max(1, t - lastT)) * 0.3;
      lastX = e.clientX; lastT = t;
      el.style.setProperty("--x", `${ox + e.clientX - sx}px`);
      el.style.setProperty("--y", `${oy + e.clientY - sy}px`);
      el.style.setProperty("--r", `${+el.dataset.r + clamp(vx * 18, -18, 18)}deg`);
    });
    const end = () => {
      el.classList.remove("dragging");
      el.style.setProperty("--r", `${el.dataset.r}deg`);
      vx = 0;
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  });

  // phones: lay polaroids out in a loose two-column pile instead of the desktop collage
  const tidyNarrow = () => {
    if (board.clientWidth >= 700) return;
    const bw = board.clientWidth, pols = $$(".pol", board), stickers = $$(".sticker", board);
    const ph = pols[0].offsetHeight * 0.82;
    pols.forEach((el, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      el.style.left = `${col ? bw - el.offsetWidth - 6 + (row % 2 ? -10 : 0) : 6 + (row % 2 ? 10 : 0)}px`;
      el.style.top = `${30 + row * ph + (col ? ph * 0.35 : 0)}px`;
    });
    const rows = Math.ceil(pols.length / 2);
    board.style.height = `${60 + rows * ph + ph * 0.5}px`;
    stickers.forEach((el, i) => {
      el.style.left = `${(i * 33 + 8) % 68}%`;
      el.style.top = `${8 + ((i + 0.5) / stickers.length) * 78}%`;
    });
  };
  tidyNarrow();

  $("#shuffle").addEventListener("click", () => {
    const bw = board.clientWidth, bh = board.clientHeight;
    $$(".drag", board).forEach((el, i) => {
      setTimeout(() => {
        const w = el.offsetWidth, h = el.offsetHeight;
        const tx = Math.random() * (bw - w), ty = Math.random() * (bh - h - 30);
        el.style.setProperty("--x", `${tx - el.offsetLeft}px`);
        el.style.setProperty("--y", `${ty - el.offsetTop}px`);
        el.dataset.r = (Math.random() * 24 - 12).toFixed(1);
        el.style.setProperty("--r", `${el.dataset.r}deg`);
        el.style.zIndex = ++z;
      }, i * 45);
    });
  });

  /* ---------- feature phones ---------- */
  $$(".phone-card").forEach((card) => {
    const phone = $(".phone", card);
    if (finePointer && !reduce) {
      card.addEventListener("pointermove", (e) => {
        const r = phone.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        phone.style.setProperty("--ry", `${(x * 22).toFixed(1)}deg`);
        phone.style.setProperty("--rx", `${(-y * 16).toFixed(1)}deg`);
      });
      card.addEventListener("pointerleave", () => { phone.style.setProperty("--ry", "0deg"); phone.style.setProperty("--rx", "0deg"); });
    }
  });
  const vio = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) {
      if (!v.src) v.src = v.dataset.src;
      if (!reduce) v.play().catch(() => {});
    } else v.pause();
  }), { threshold: 0.25 });
  $$(".phone video").forEach((v) => vio.observe(v));

  /* ---------- stat count-up ---------- */
  const cio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    cio.unobserve(e.target);
    const el = e.target, target = +el.dataset.count, suf = el.dataset.suffix, t0 = performance.now(), dur = reduce ? 1 : 1600;
    const tick = (t) => {
      const p = clamp((t - t0) / dur, 0, 1), eased = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(target * eased).toLocaleString() + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { threshold: 0.6 });
  $$("[data-count]").forEach((el) => cio.observe(el));

  /* ---------- reveal ---------- */
  const rio = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); rio.unobserve(e.target); }
  }), { threshold: 0.15 });
  $$(".section-head, .phone-card, .stat, .final-card").forEach((el, i) => {
    el.classList.add("reveal");
    el.style.transitionDelay = `${(i % 3) * 90}ms`;
    rio.observe(el);
  });

  /* ---------- sparkle cursor trail ---------- */
  /* ---------- custom cursor ---------- */
  const cursorEl = $("#cursor");
  if (cursorEl && finePointer) {
    document.addEventListener("pointermove", (e) => {
      cursorEl.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
      cursorEl.style.opacity = "1";
    }, { passive: true });
    document.addEventListener("pointerleave", () => { cursorEl.style.opacity = "0"; });
    document.addEventListener("pointerover", (e) => {
      cursorEl.classList.toggle("cursor-link", !!e.target.closest("a, button"));
    });
  }

  if (finePointer && !reduce) {
    const colors = ["#ff3ec9", "#2bb7ff", "#9b3dff", "#c02dff", "#ff6ab0", "#a0d4ff"];
    let last = 0;
    addEventListener("pointermove", (e) => {
      const t = performance.now();
      if (t - last < 40) return;
      last = t;
      const s = document.createElementNS(NS, "svg");
      s.classList.add("spark");
      s.innerHTML = '<use href="#sparkle"/>';
      s.style.left = e.clientX + "px";
      s.style.top = e.clientY + "px";
      s.style.fill = colors[(Math.random() * colors.length) | 0];
      s.style.setProperty("--dx", `${(Math.random() - 0.5) * 40}px`);
      s.style.setProperty("--dy", `${Math.random() * 30 + 10}px`);
      document.body.appendChild(s);
      s.addEventListener("animationend", () => s.remove());
    }, { passive: true });
  }
})();
