// Luz em tempo real do vidro do painel: uma única fonte de luz para todas as superfícies.
// No computador ela segue o mouse; no celular, a inclinação do aparelho (giroscópio); parada, fica no
// alto à esquerda e o reflexo desliza conforme a página rola. Um cálculo por quadro
// (requestAnimationFrame), só nos elementos visíveis, escrevendo variáveis usadas em transform
// (sem layout nem repintura). Desligado quando o sistema pede menos movimento.
(() => {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const GLASS = ".panel, .stat-card, .metric, .login-card";
  const TILT = ".stat-card, .metric";
  const MAX_TILT = 4; // graus
  const visible = new Set();
  const watched = new WeakSet();
  const vis = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    request();
  });
  // O Blazor troca o conteúdo da página na navegação: novas superfícies passam a ser observadas.
  const scan = () => {
    for (const el of visible) if (!el.isConnected) visible.delete(el);
    document.querySelectorAll(GLASS).forEach((el) => {
      if (!watched.has(el)) { watched.add(el); vis.observe(el); }
    });
  };

  let light = null, tilted = null, pointer = null, queued = false;
  const frame = () => {
    queued = false;
    const lx = light ? light.x : innerWidth * 0.3;
    const ly = light ? light.y : -innerHeight * 0.15;
    for (const el of visible) {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--hx", `${Math.round(lx - r.left)}px`);
      el.style.setProperty("--hy", `${Math.round(ly - r.top)}px`);
    }
    if (tilted && pointer) {
      const r = tilted.getBoundingClientRect();
      const px = Math.min(Math.max((pointer.x - r.left) / r.width, 0), 1) - 0.5;
      const py = Math.min(Math.max((pointer.y - r.top) / r.height, 0), 1) - 0.5;
      tilted.style.setProperty("--ry", `${(px * 2 * MAX_TILT).toFixed(2)}deg`);
      tilted.style.setProperty("--rx", `${(-py * 2 * MAX_TILT).toFixed(2)}deg`);
    }
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    pointer = light = { x: e.clientX, y: e.clientY };
    const t = e.target.closest?.(TILT) || null;
    if (t !== tilted) { tilted?.style.removeProperty("--rx"); tilted?.style.removeProperty("--ry"); tilted = t; }
    request();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { light = null; request(); });
  // capture: também pega a rolagem de áreas internas (tabelas, barra lateral).
  addEventListener("scroll", request, { passive: true, capture: true });
  addEventListener("resize", request);

  // Giroscópio (celular/tablet). No iPhone o Safari pede permissão no primeiro toque; se negar, a luz fica fixa.
  const onTilt = (e) => {
    if (e.gamma == null || e.beta == null) return;
    const g = Math.max(-45, Math.min(45, e.gamma));
    const b = Math.max(0, Math.min(90, e.beta));
    light = { x: innerWidth * (0.5 + g / 60), y: innerHeight * (-0.2 + (b - 30) / 60) };
    request();
  };
  if (matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window) {
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      addEventListener("touchend", () => DeviceOrientationEvent.requestPermission()
        .then((st) => { if (st === "granted") addEventListener("deviceorientation", onTilt); })
        .catch(() => {}), { once: true });
    } else addEventListener("deviceorientation", onTilt);
  }

  let pending = 0;
  new MutationObserver(() => {
    if (pending) return;
    pending = requestAnimationFrame(() => { pending = 0; scan(); request(); });
  }).observe(document.body, { childList: true, subtree: true });
  scan();
  request();
})();
