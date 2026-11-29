/**
 * Miniatura do caderno voando em curva até o carrinho (Web Animations API).
 * Com prefers-reduced-motion não anima. O clone é removido ao terminar.
 */
export function flyToCart(origin: HTMLElement | null) {
  if (typeof window === "undefined" || !origin) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = document.getElementById("cart-thumb");
  if (!target) return;

  const from = origin.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const w = 80;
  const h = 104;
  const startX = from.left + from.width / 2 - w / 2;
  const startY = from.top + from.height / 2 - h / 2;
  const dx = to.left + to.width / 2 - (startX + w / 2);
  const dy = to.top + to.height / 2 - (startY + h / 2);

  const img = document.createElement("img");
  img.src = "/img/caderno-real.jpg";
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  Object.assign(img.style, {
    position: "fixed",
    left: `${startX}px`,
    top: `${startY}px`,
    width: `${w}px`,
    height: `${h}px`,
    objectFit: "cover",
    borderRadius: "7px",
    boxShadow: "0 14px 40px #06102eaa",
    zIndex: "200",
    pointerEvents: "none",
    willChange: "transform, opacity",
  });
  document.body.appendChild(img);

  // Ponto do meio levantado: trajetória em arco.
  const lift = Math.min(160, Math.abs(dy) * 0.35 + 60);
  const anim = img.animate(
    [
      { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(0.7) rotate(6deg)`, opacity: 0.95, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.3) rotate(12deg)`, opacity: 0.2 },
    ],
    { duration: 850, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" },
  );
  const cleanup = () => img.remove();
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
  setTimeout(cleanup, 1200);
}
