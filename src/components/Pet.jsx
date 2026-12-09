import { useEffect, useRef } from "react";
import "../styles/pet.css";

// Frame layout for the sprite sheets (8 columns each): reactions = 8x4,
// actions = 8x1. Cell = 128px.
const FRAMES = {
  idle: [
    "reactions",
    [
      [0, 0],
      [0, 1],
    ],
    900,
  ],
  wave: [
    "reactions",
    [
      [0, 2],
      [0, 3],
    ],
    320,
  ],
  pointRight: ["reactions", [[0, 4]], 1000],
  pointLeft: ["reactions", [[0, 5]], 1000],
  sleepy: ["reactions", [[0, 6]], 1000],
  wake: ["reactions", [[0, 7]], 1000],
  happy: ["reactions", [[1, 0]], 1000],
  laugh: [
    "reactions",
    [
      [1, 1],
      [1, 2],
    ],
    150,
  ],
  surprised: ["reactions", [[1, 3]], 1000],
  dance: [
    "reactions",
    [
      [1, 4],
      [1, 5],
    ],
    240,
  ],
  shy: ["reactions", [[1, 6]], 1000],
  angry: ["reactions", [[1, 7]], 1000],
  arms: ["reactions", [[2, 0]], 1000],
  cry: ["reactions", [[2, 1]], 1000],
  thumbs: ["reactions", [[2, 2]], 1000],
  neutral: ["reactions", [[2, 3]], 1000],
  sleep: [
    "reactions",
    [
      [3, 1],
      [3, 0],
    ],
    900,
  ],
  walk: [
    "actions",
    [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [0, 5],
      [0, 6],
      [0, 7],
    ],
    130,
  ],
};

export default function Pet() {
  const petRef = useRef(null);
  const spriteRef = useRef(null);

  useEffect(() => {
    const pet = petRef.current;
    const sprite = spriteRef.current;
    if (!pet || !sprite) return undefined;

    const reduceMotion = !!(
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

    const state = {
      current: "",
      lockUntil: 0,
      sleeping: false,
      hovering: false,
      clicks: 0,
    };

    let animTimer = null;
    let idleTimer = null;
    let sleepTimer = null;
    let clickTimer = null;
    let walkTimer = null;
    let moveRaf = null;
    let lastSheet = "reactions";
    let lastRc = [0, 0];
    let lastEvent = null;
    const pending = new Set();

    function later(fn, ms) {
      const id = setTimeout(() => {
        pending.delete(id);
        fn();
      }, ms);
      pending.add(id);
      return id;
    }

    function cellSize() {
      return pet.clientHeight || 128;
    }

    function showFrame(sheet, rc) {
      lastSheet = sheet;
      lastRc = rc;
      pet.dataset.sheet = sheet;
      const c = cellSize();
      sprite.style.backgroundPosition = -rc[1] * c + "px " + -rc[0] * c + "px";
    }

    function stopAnim() {
      if (animTimer) {
        clearInterval(animTimer);
        animTimer = null;
      }
    }

    function setAnimState(name) {
      const def = FRAMES[name];
      if (!def) return;
      const sheet = def[0];
      const frames = def[1];
      const speed = def[2] || 500;

      if (state.current === name && (animTimer || frames.length === 1)) return;

      state.current = name;
      pet.dataset.state = name;
      stopAnim();
      showFrame(sheet, frames[0]);

      if (frames.length > 1 && !reduceMotion) {
        let i = 1;
        animTimer = setInterval(() => {
          if (i >= frames.length) i = 0;
          showFrame(sheet, frames[i]);
          i += 1;
        }, speed);
      }
    }

    function lock(ms) {
      state.lockUntil = Date.now() + ms;
    }

    function isLocked() {
      return Date.now() < state.lockUntil;
    }

    function goIdle() {
      pet.dataset.face = "right";
      setAnimState("idle");
    }

    function wake() {
      if (!state.sleeping) return;
      state.sleeping = false;
      lock(650);
      setAnimState("wake");
      later(() => {
        if (isLocked()) return;
        if (state.hovering) setAnimState("wave");
        else goIdle();
      }, 650);
    }

    function resetActivity() {
      clearTimeout(idleTimer);
      clearTimeout(sleepTimer);
      wake();

      idleTimer = setTimeout(() => {
        if (!isLocked() && !state.hovering && !state.sleeping) {
          setAnimState("sleepy");
        }
      }, 8000);

      sleepTimer = setTimeout(() => {
        if (!isLocked() && !state.hovering) {
          state.sleeping = true;
          setAnimState("sleep");
        }
      }, 12000);
    }

    function startWalk(face) {
      pet.dataset.face = face;
      setAnimState("walk");
      clearTimeout(walkTimer);
      walkTimer = setTimeout(() => {
        if (!isLocked() && !state.hovering) {
          goIdle();
        }
      }, 700);
    }

    function handleMove() {
      const e = lastEvent;
      if (!e) return;

      resetActivity();
      if (isLocked() || state.hovering) return;

      const rect = pet.getBoundingClientRect();
      const w = rect.width || 128;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < w * 0.9) {
        clearTimeout(walkTimer);
        pet.dataset.face = "right";
        setAnimState("surprised");
        return;
      }

      if (dist < w * 2.4 && Math.abs(dx) > Math.abs(dy) * 1.1) {
        startWalk(dx > 0 ? "right" : "left");
        return;
      }

      clearTimeout(walkTimer);
      goIdle();
    }

    function pokeAnimation() {
      pet.classList.remove("is-poked");
      void pet.offsetWidth;
      pet.classList.add("is-poked");
      later(() => pet.classList.remove("is-poked"), 340);
    }

    function settleAfterLock(delay) {
      later(() => {
        if (isLocked()) return;
        if (state.hovering) setAnimState("wave");
        else goIdle();
      }, delay);
    }

    function reactToClick() {
      resetActivity();
      state.clicks += 1;
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => {
        state.clicks = 0;
      }, 900);
      pokeAnimation();

      if (state.clicks >= 3) {
        state.clicks = 0;
        lock(1400);
        setAnimState("dance");
        settleAfterLock(1400);
      } else {
        lock(650);
        setAnimState("happy");
        settleAfterLock(650);
      }
    }

    function onEnter() {
      state.hovering = true;
      resetActivity();
      clearTimeout(walkTimer);
      if (isLocked()) return;
      setAnimState("wave");
    }

    function onLeave() {
      state.hovering = false;
      if (isLocked()) return;
      goIdle();
    }

    function onKeyDown(e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        reactToClick();
      }
    }

    function onMouseMove(e) {
      lastEvent = e;
      if (moveRaf) return;
      moveRaf = window.requestAnimationFrame(() => {
        moveRaf = null;
        handleMove();
      });
    }

    function onResize() {
      showFrame(lastSheet, lastRc);
    }

    pet.addEventListener("mouseenter", onEnter);
    pet.addEventListener("mouseleave", onLeave);
    pet.addEventListener("click", reactToClick);
    pet.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("keydown", resetActivity, { passive: true });
    window.addEventListener("resize", onResize);

    setAnimState("idle");
    resetActivity();

    return () => {
      stopAnim();
      clearTimeout(idleTimer);
      clearTimeout(sleepTimer);
      clearTimeout(clickTimer);
      clearTimeout(walkTimer);
      pending.forEach(clearTimeout);
      if (moveRaf) window.cancelAnimationFrame(moveRaf);
      pet.removeEventListener("mouseenter", onEnter);
      pet.removeEventListener("mouseleave", onLeave);
      pet.removeEventListener("click", reactToClick);
      pet.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("keydown", resetActivity);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div
      ref={petRef}
      id="pet"
      className="pet"
      role="button"
      tabIndex={0}
      aria-label="Pixel buddy - click me!"
    >
      <div ref={spriteRef} className="pet-sprite" />
    </div>
  );
}
