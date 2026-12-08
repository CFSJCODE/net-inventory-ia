"use client";

import { useEffect } from "react";

const GLASS = ".glass";
const TILT = ".card-interactive";
const MAX_TILT = 4; // graus

/**
 * Luz em tempo real do vidro: uma única fonte de luz para todos os cards. No computador ela segue o mouse;
 * no celular, a inclinação do aparelho (giroscópio); parada, fica no alto à esquerda e o reflexo desliza
 * com a rolagem. Um cálculo por quadro, só nos elementos visíveis, escrevendo variáveis usadas em
 * transform (sem layout nem repintura). Desligado quando o sistema pede menos movimento.
 */
export function GlassLight() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const visible = new Set<HTMLElement>();
    const watched = new WeakSet<Element>();
    let light: { x: number; y: number } | null = null;
    let pointer: { x: number; y: number } | null = null;
    let tilted: HTMLElement | null = null;
    let queued = false;
    let raf = 0;

    const frame = () => {
      queued = false;
      const lx = light ? light.x : innerWidth * 0.3;
      const ly = light ? light.y : -innerHeight * 0.15;
      for (const el of visible) {
        if (!el.isConnected) { visible.delete(el); continue; }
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
    const request = () => {
      if (!queued) { queued = true; raf = requestAnimationFrame(frame); }
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target as HTMLElement);
        else visible.delete(e.target as HTMLElement);
      }
      request();
    });
    const scan = () => {
      document.querySelectorAll(GLASS).forEach((el) => {
        if (!watched.has(el)) { watched.add(el); io.observe(el); }
      });
    };
    // Páginas trocam o conteúdo sem recarregar: novos cards passam a ser observados.
    let pending = 0;
    const mo = new MutationObserver(() => {
      if (pending) return;
      pending = requestAnimationFrame(() => { pending = 0; scan(); request(); });
    });

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer = light = { x: e.clientX, y: e.clientY };
      const t = (e.target as Element | null)?.closest<HTMLElement>(TILT) ?? null;
      if (t !== tilted) {
        tilted?.style.removeProperty("--rx");
        tilted?.style.removeProperty("--ry");
        tilted = t;
      }
      request();
    };
    const onLeave = () => { light = null; request(); };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      const g = Math.max(-45, Math.min(45, e.gamma));
      const b = Math.max(0, Math.min(90, e.beta));
      light = { x: innerWidth * (0.5 + g / 60), y: innerHeight * (-0.2 + (b - 30) / 60) };
      request();
    };
    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    addEventListener("scroll", request, { passive: true, capture: true });
    addEventListener("resize", request);
    const coarse = matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window;
    // iPhone: o Safari só libera o giroscópio depois de um toque e com permissão; outros aparelhos liberam direto.
    const askPermission = () => {
      const req = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
      req?.().then((st) => { if (st === "granted") addEventListener("deviceorientation", onTilt); }).catch(() => {});
    };
    if (coarse) {
      if (typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission === "function") {
        addEventListener("touchend", askPermission, { once: true });
      } else addEventListener("deviceorientation", onTilt);
    }
    // Só depois que a página terminou de carregar e hidratar: escrever no style antes disso confunde a
    // hidratação do React.
    const start = () => { mo.observe(document.body, { childList: true, subtree: true }); scan(); request(); };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const kick = () => (idle ? idle(start) : setTimeout(start, 200));
    if (document.readyState === "complete") kick();
    else addEventListener("load", kick, { once: true });
    return () => {
      removeEventListener("load", kick);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(pending);
      io.disconnect();
      mo.disconnect();
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      removeEventListener("scroll", request, { capture: true });
      removeEventListener("resize", request);
      removeEventListener("deviceorientation", onTilt);
      removeEventListener("touchend", askPermission);
    };
  }, []);
  return null;
}
