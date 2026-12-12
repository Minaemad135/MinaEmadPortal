import { useEffect, useState } from "react";
import { FRAMES, SHEETS } from "../../lib/petFrames.js";

function prefersReducedMotion() {
  return !!(
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export default function PetSprite({ animation }) {
  const [index, setIndex] = useState(0);
  const [sheetKey, frames, speed] = FRAMES[animation] || FRAMES.idle;
  const sheet = SHEETS[sheetKey] || SHEETS.reactions;

  useEffect(() => {
    setIndex(0);
  }, [animation]);

  useEffect(() => {
    if (frames.length <= 1 || prefersReducedMotion()) return undefined;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % frames.length),
      speed || 500,
    );
    return () => clearInterval(timer);
  }, [animation, frames, speed]);

  const cell = frames[Math.min(index, frames.length - 1)];

  return (
    <div
      className="pet-sprite"
      style={{
        backgroundSize: `calc(var(--cell) * ${sheet.cols}) calc(var(--cell) * ${sheet.rows})`,
        backgroundPosition: `calc(var(--cell) * ${-cell[1]}) calc(var(--cell) * ${-cell[0]})`,
      }}
    />
  );
}
