/**
 * Cadernos voando em curva até o carrinho (Web Animations API), um para cada caderno adicionado.
 * Com prefers-reduced-motion não anima. Os clones são removidos ao terminar.
 */
export function flyToCart(origin: HTMLElement | null, count = 1) {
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
  const targetX = to.left + to.width / 2;
  const targetY = to.top + to.height / 2;
  const total = Math.max(1, Math.min(3, count));

  for (let n = 0; n < total; n++) {
    // Cada caderno sai levemente deslocado e um pouco depois do anterior.
    const x = startX + (n - (total - 1) / 2) * 18;
    const dx = targetX - (x + w / 2);
    const dy = targetY - (startY + h / 2);
    const lift = Math.min(160, Math.abs(dy) * 0.35 + 60);

    const img = document.createElement("img");
    img.src = "/img/caderno-espiral.png";
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    Object.assign(img.style, {
      position: "fixed",
      left: `${x}px`,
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

    const anim = img.animate(
      [
        { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(0.7) rotate(${6 + n * 3}deg)`, opacity: 0.95, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.3) rotate(${12 + n * 4}deg)`, opacity: 0.2 },
      ],
      { duration: 850, delay: n * 130, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "both" },
    );
    const cleanup = () => img.remove();
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
    setTimeout(cleanup, 1300 + n * 130);
  }
}
