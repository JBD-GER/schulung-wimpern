// Animate a single control, leaving focus, the illustrated model and scroll position intact.
export function shakeMistake(element: HTMLElement | null) {
  if (
    !element?.animate ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  )
    return;

  const id = "practice-retry";
  element
    .getAnimations?.()
    .find((motion) => motion.id === id)
    ?.cancel();
  element.animate(
    [0, -3, 3, -2, 1, 0].map((x) => ({ translate: `${x}px 0` })),
    { id, duration: 300, easing: "ease-out" },
  );
}
