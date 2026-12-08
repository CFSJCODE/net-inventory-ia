// NetInventory — comportamento comum a todas as páginas do site:
// menu (celular e sombra ao rolar), links antigos de página única, âncoras suaves, entrada ao rolar,
// onda do clique, estados do botão de download e a luz do vidro calculada em tempo real.
(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Links antigos do site de página única (ex.: /#faq) vão para a página nova.
  const LEGACY = {
    ia: "/ia", "chave-ia": "/ia#chave-ia", ferramentas: "/ferramentas", historico: "/historico",
    usuarios: "/equipe", "como-funciona": "/instalar", configurar: "/instalar#configurar",
    download: "/instalar#download", faq: "/duvidas",
  };
  const home = location.pathname === "/" || location.pathname.endsWith("/index.html");
  const legacy = home && LEGACY[location.hash.slice(1)];
  if (legacy) { location.replace(legacy); return; }

  document.getElementById("year")?.replaceChildren(String(new Date().getFullYear()));

  // Âncoras da mesma página rolam suavemente sem deixar "#" no endereço.
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    const id = link.getAttribute("href").slice(1);
    const target = id ? document.getElementById(id) : null;
    if (id && !target) return;
    e.preventDefault();
    if (target) target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    else scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    history.replaceState(null, "", location.pathname + location.search);
  });
  // Quem chega com "/pagina#secao" vai até a seção; depois o endereço fica limpo.
  if (location.hash) {
    addEventListener("load", () => {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
      history.replaceState(null, "", location.pathname + location.search);
    });
  }

  // Link do LinkedIn do desenvolvedor: preencha aqui e os botões aparecem.
  const LINKEDIN_URL = "https://www.linkedin.com/in/douglaspiero/";
  if (LINKEDIN_URL) {
    document.querySelectorAll("[data-linkedin]").forEach((a) => { a.href = LINKEDIN_URL; a.hidden = false; });
    document.querySelectorAll("[data-linkedin-footer]").forEach((el) => (el.hidden = false));
  }

  // Menu: sombra mais funda ao rolar; no celular o botão "Menu" abre os links dentro do vidro.
  const nav = document.querySelector("nav");
  const navGlass = nav.querySelector(".wrap");
  const toggle = nav.querySelector(".nav-toggle");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  toggle?.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Fechar" : "Menu";
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) toggle.click(); });

  // Entrada suave dos blocos quando aparecem na tela.
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  // Onda no ponto do clique em botões e abas (feedback imediato, < 100 ms).
  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".btn, .tab");
    if (!el || reduceMotion) return;
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2;
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    el.append(dot);
    dot.addEventListener("animationend", () => dot.remove());
  });

  // Download do instalador: clique → carregando (300 ms) → "Download iniciado", e volta ao normal.
  document.querySelectorAll('a.btn[href$=".exe"]').forEach((a) => {
    const original = a.innerHTML;
    a.addEventListener("click", () => {
      if (a.dataset.state) return;
      a.dataset.state = "loading";
      a.setAttribute("aria-busy", "true");
      a.innerHTML = '<span class="btn-status"><span class="spinner" aria-hidden="true"></span>Preparando download…</span>';
      setTimeout(() => {
        a.dataset.state = "done";
        a.removeAttribute("aria-busy");
        a.innerHTML = '<span class="btn-status" role="status"><svg class="icon"><use href="/icons.svg#i-check"/></svg>Download iniciado — veja a pasta Downloads</span>';
        setTimeout(() => { delete a.dataset.state; a.innerHTML = original; }, 3500);
      }, 300);
    });
  });

  // Luz em tempo real: uma única fonte de luz para todo o vidro. No computador ela segue o mouse;
  // no celular, a inclinação do aparelho (giroscópio); parada, fica no alto à esquerda e o reflexo
  // desliza conforme a página rola. Um cálculo por quadro (requestAnimationFrame), só nos elementos
  // visíveis, escrevendo variáveis usadas em transform (sem layout nem repintura).
  if (reduceMotion) return;
  const GLASS = "nav .wrap, .feature, .step, .config-card, .role, .author, .req, .free, .download, .next-card, .faq-panel";
  const TILT = ".feature, .step, .role, .next-card";
  const MAX_TILT = 4; // graus
  const visible = new Set([navGlass]);
  const vis = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))));
  document.querySelectorAll(GLASS).forEach((el) => vis.observe(el));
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
  addEventListener("scroll", request, { passive: true });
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
  request();
})();
