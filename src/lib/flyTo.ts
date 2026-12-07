/* Vuela la foto del post hasta "Mi Garage". done() se llama al aterrizar
   (o enseguida si no hay animación: reduce motion, sin destino visible, etc.). */
export function flyToGarage(from: Element | null, done: () => void) {
  const src = from?.closest(".post")?.querySelector<HTMLElement>(".photo");
  const dst = [...document.querySelectorAll<HTMLElement>("[data-fly-target]")]
    .find(e => e.getBoundingClientRect().width > 0);
  if (!src || !dst || matchMedia("(prefers-reduced-motion: reduce)").matches) return done();

  const a = src.getBoundingClientRect();
  const b = dst.getBoundingClientRect();
  const s = 0.1;
  const dx = b.left + b.width / 2 - (a.width * s) / 2 - a.left;
  const dy = b.top + b.height / 2 - (a.height * s) / 2 - a.top;

  const ghost = src.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("role");
  ghost.removeAttribute("aria-label");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`,
    margin: "0", zIndex: "300", pointerEvents: "none", transformOrigin: "top left", willChange: "transform",
  });
  document.body.appendChild(ghost);

  const land = () => {
    ghost.remove();
    dst.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 380 });
    done();
  };
  ghost.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.35 - 40}px) scale(0.35)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.2 },
    ],
    { duration: 750, easing: "cubic-bezier(.5,0,.2,1)" },
  ).finished.then(land, land);
}
