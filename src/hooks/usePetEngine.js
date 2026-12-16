import { useCallback, useEffect, useRef, useState } from "react";
import { MOOD_ANIMATION } from "../lib/petFrames.js";
import { pickPhrase } from "../lib/petSpeech.js";
import {
  createPetState,
  updatePet,
  PET_PHYSICS_CONFIG,
} from "../game/petPhysics.js";
import { createInput } from "../game/input.js";

const FIXED_DT = 1 / 60; // 60 Hz fixed timestep
const MAX_ACCUMULATOR = 0.1; // clamp dt to ~100ms to avoid spiral-of-death
const FLOOR_GAP = 12;
const OBSTACLE_SELECTOR =
  "main section, main footer, .panel, .card, .report-card, .analysis-card";

const raf = (cb) => setTimeout(cb, 16);
const cancelRaf = clearTimeout;

export default function usePetEngine(petRef) {
  const [animation, setAnimation] = useState("idle");
  const [face, setFaceState] = useState("right");
  const [speech, setSpeech] = useState(null);
  const [petState, setPetState] = useState("grounded");
  const [wallSide, setWallSide] = useState(null);
  const [wallGraceTimer, setWallGraceTimer] = useState(0);
  const [wallLockTimer, setWallLockTimer] = useState(0);

  // ---- Physics state (mutable ref, NOT React state) ----
  const physicsState = useRef(null);
  const input = useRef(null);
  const worldRef = useRef({
    width: window.innerWidth,
    height: window.innerHeight,
    floor: 0,
    obstacles: [],
  });
  const sizeRef = useRef({ w: 128, h: 128 });

  // ---- Refs (mutable, not React state) ----
  const animRef = useRef("idle");
  const groundedRef = useRef(true);
  const keys = useRef(new Set());
  const mood = useRef("idle");
  const clicks = useRef(0);
  const jumpTimes = useRef([]);
  const lastMouse = useRef(null);
  const hovering = useRef(false);
  const sleeping = useRef(false);
  const lockUntil = useRef(0);
  const speechTimer = useRef(null);
  const clickTimer = useRef(null);
  const chatterTimer = useRef(null);
  const idleTimer = useRef(null);
  const sleepTimer = useRef(null);
  const timers = useRef(new Set());
  const moveRaf = useRef(null);
  const rafId = useRef(null);

  const later = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
    return id;
  }, []);

  const isLocked = () => Date.now() < lockUntil.current;
  const lock = (ms) => {
    lockUntil.current = Date.now() + ms;
  };

  const moodAnimation = () => MOOD_ANIMATION[mood.current] || "idle";

  const setAnim = useCallback((name) => {
    if (animRef.current === name) return;
    animRef.current = name;
    setAnimation(name);
  }, []);

  const applyPos = useCallback(() => {
    const el = petRef.current;
    const s = physicsState.current;
    if (!el || !s) return;

    // Position goes on the wrapper (speech bubble moves with it, unflipped)
    el.style.left = `${Math.round(s.x)}px`;
    el.style.top = `${Math.round(s.y)}px`;

    // Flip, squash/stretch and lean go only on the sprite
    const sprite = el.querySelector(".pet-sprite");
    if (!sprite) return;

    // The art faces right by default, so only flip when facing left
    const flip =
      s.state === "wallslide"
        ? s.wallSide === "left"
          ? -1 // face left into wall on left
          : 1 // face right into wall on right
        : s.face === "left"
          ? -1
          : 1;

    let sx = 1;
    let sy = 1;
    let rotation = 0;

    if (s.state === "rising") {
      sx = 0.96;
      sy = 1.08;
    } else if (s.state === "falling") {
      const t = Math.min(Math.abs(s.vy) / PET_PHYSICS_CONFIG.maxFallSpeed, 1);
      sx = 1 - 0.04 * t;
      sy = 1 + 0.08 * t;
    } else if (s.state === "land" && s.landSquashTimer > 0) {
      const p = s.landSquashTimer / PET_PHYSICS_CONFIG.landSquashDurationMs;
      sx = 1 + 0.15 * p;
      sy = 1 - 0.15 * p;
    } else if (s.state === "wallslide") {
      rotation = 0; // the drawn pose already leans into the wall
    }

    sprite.style.transformOrigin = "bottom center";
    sprite.style.transform = `scaleX(${flip}) scale(${sx}, ${sy}) rotate(${rotation}deg)`;
  }, [petRef]);

  const speak = useCallback(
    (event) => {
      const text = pickPhrase(event);
      if (!text) return;
      const s = physicsState.current;
      const cx = s ? s.x + s.width / 2 : window.innerWidth / 2;
      const align = cx > window.innerWidth / 2 ? "right" : "left";
      setSpeech({ text, align });
      clearTimeout(speechTimer.current);
      speechTimer.current = later(() => setSpeech(null), 2600);
    },
    [later],
  );

  const collectObstacles = useCallback(() => {
    const { h } = sizeRef.current;
    const floor = window.innerHeight - h - FLOOR_GAP;

    worldRef.current.width = window.innerWidth;
    worldRef.current.height = window.innerHeight;
    worldRef.current.floor = floor;

    worldRef.current.obstacles = [
      ...document.querySelectorAll(OBSTACLE_SELECTOR),
    ]
      .map((node) => node.getBoundingClientRect())
      .filter(
        (rect) =>
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > 0 &&
          rect.top < window.innerHeight &&
          // Only real platforms above the floor; ignore anything at or below it
          rect.top < floor - 8,
      );
  }, []);

  const wake = useCallback(() => {
    if (!sleeping.current) return;
    sleeping.current = false;
    // Reset mood so the pet doesn't fall back into "sleep" after waking
    mood.current = "idle";
    lock(650);
    setAnim("wake");
    later(() => {
      if (isLocked()) return;
      setAnim(hovering.current ? "wave" : moodAnimation());
    }, 650);
  }, [later, setAnim]);

  const resetActivity = useCallback(() => {
    // Any activity clears the sleepy/sleep mood, even if we weren't asleep yet
    if (mood.current === "sleepy" || mood.current === "sleep") {
      mood.current = "idle";
    }
    clearTimeout(idleTimer.current);
    clearTimeout(sleepTimer.current);
    wake();
    idleTimer.current = setTimeout(() => {
      if (isLocked() || hovering.current || sleeping.current) return;
      mood.current = "sleepy";
      setAnim("sleepy");
      speak("sleepy");
    }, 12000);
    sleepTimer.current = setTimeout(() => {
      if (isLocked() || hovering.current) return;
      sleeping.current = true;
      mood.current = "sleep";
      setAnim("sleep");
    }, 20000);
  }, [setAnim, speak, wake]);

  const handleMove = useCallback(() => {
    const event = lastMouse.current;
    if (!event) return;
    resetActivity();
    const s = physicsState.current;
    if (
      isLocked() ||
      hovering.current ||
      !s ||
      !s.grounded ||
      keys.current.size
    )
      return;

    const cx = s.x + s.width / 2;
    const cy = s.y + s.height / 2;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Facing is driven only by walking in physicsState, never by the mouse

    if (dist < s.width * 0.9) {
      mood.current = "curious";
      setAnim("laugh");
      return;
    }
    if (mood.current === "curious") mood.current = "idle";
    setAnim(moodAnimation());
  }, [resetActivity, setAnim, moodAnimation]);

  const poke = useCallback(() => {
    const el = petRef.current;
    if (!el) return;
    el.classList.remove("is-poked");
    void el.offsetWidth;
    el.classList.add("is-poked");
    later(() => el.classList.remove("is-poked"), 340);
  }, [later, petRef]);

  const settle = useCallback(
    (delay) => {
      later(() => {
        if (isLocked()) return;
        if (mood.current === "happy") mood.current = "idle";
        setAnim(hovering.current ? "wave" : moodAnimation());
      }, delay);
    },
    [later, setAnim],
  );

  const updateAnimationFromPhysics = useCallback(() => {
    const s = physicsState.current;
    if (!s) return;

    if (s.state === "land") setAnim("land");
    else if (s.state === "rising") setAnim("jump");
    else if (s.state === "falling") setAnim("fall");
    else if (s.state === "wallslide") setAnim("wallslide");
    else if (input.current?.get().crawling && s.grounded) setAnim("crawl");
    else if (s.vx !== 0) setAnim("walk");
    else if (s.grounded && !isLocked()) setAnim(moodAnimation());
  }, [setAnim, moodAnimation]);

  useEffect(() => {
    const el = petRef.current;
    if (!el) return undefined;

    // ---- Initialize input module ----
    input.current = createInput();

    // ---- Initialize physics state ----
    const measure = () => {
      sizeRef.current = { w: el.clientWidth || 128, h: el.clientHeight || 128 };
    };
    measure();

    physicsState.current = createPetState({
      x: Math.max(0, window.innerWidth - sizeRef.current.w - 24),
      y: Math.max(0, window.innerHeight - sizeRef.current.h - FLOOR_GAP),
      width: sizeRef.current.w,
      height: sizeRef.current.h,
    });

    collectObstacles();
    applyPos();

    const onResize = () => {
      measure();
      collectObstacles();
      const s = physicsState.current;
      s.x = Math.min(s.x, Math.max(0, window.innerWidth - s.width));
      s.y = Math.min(
        s.y,
        Math.max(0, window.innerHeight - s.height - FLOOR_GAP),
      );
      applyPos();
    };

    // ---- Document-level keyboard input (feeds input module) ----
    const onDocKeyDown = (event) => {
      input.current.onKeyDown(event);
      const key = event.key.toLowerCase();
      if (
        key === "arrowleft" ||
        key === "arrowright" ||
        key === "arrowdown" ||
        key === " " ||
        key === "arrowup" ||
        key === "w"
      ) {
        event.preventDefault();
      }
      resetActivity();
    };

    const onDocKeyUp = (event) => {
      input.current.onKeyUp(event);
    };

    const onMouseMove = (event) => {
      lastMouse.current = event;
      if (moveRaf.current) return;
      moveRaf.current = raf(() => {
        moveRaf.current = null;
        handleMove();
      });
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", collectObstacles, { passive: true });
    document.addEventListener("keydown", onDocKeyDown);
    document.addEventListener("keyup", onDocKeyUp);
    document.addEventListener("mousemove", onMouseMove, { passive: true });

    speak("greeting");
    resetActivity();

    const scheduleChatter = () => {
      chatterTimer.current = setTimeout(
        () => {
          if (!document.hidden && !sleeping.current) speak("idle");
          scheduleChatter();
        },
        25000 + Math.random() * 20000,
      );
    };
    scheduleChatter();

    // ---- Fixed-timestep game loop ----
    let lastTime = performance.now();
    let accumulator = 0;

    function step(timestamp) {
      rafId.current = null;
      // RAF passes a high-res timestamp; setTimeout fallback (jsdom) does not.
      const now = timestamp !== undefined ? timestamp : performance.now();
      const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : FIXED_DT;
      lastTime = now;
      accumulator += Math.min(dt, MAX_ACCUMULATOR);

      while (accumulator >= FIXED_DT) {
        // Merge input-module state with React keys ref as a fallback,
        // so keyboard events dispatched directly on the pet element
        // (e.g. in tests) still drive movement.
        const rawInput = input.current ? input.current.get() : {};
        const mergedInput = {
          left: rawInput.left || keys.current.has("ArrowLeft"),
          right: rawInput.right || keys.current.has("ArrowRight"),
          jump: rawInput.jump,
          jumpPressed: rawInput.jumpPressed,
          jumpReleased: rawInput.jumpReleased,
          crawling: rawInput.crawling || keys.current.has("ArrowDown"),
        };

        // Compare against the previous physics state, not stale React values
        const prev = physicsState.current;
        const { state: newState, events } = updatePet(
          prev,
          mergedInput,
          FIXED_DT,
          worldRef.current,
        );
        physicsState.current = newState;
        groundedRef.current = newState.grounded;

        if (newState.state !== prev?.state) setPetState(newState.state);
        if (newState.face !== prev?.face) setFaceState(newState.face);
        if (newState.wallSide !== prev?.wallSide) {
          setWallSide(newState.wallSide);
        }
        if (newState.wallGraceTimer !== prev?.wallGraceTimer) {
          setWallGraceTimer(newState.wallGraceTimer);
        }
        if (newState.wallLockTimer !== prev?.wallLockTimer) {
          setWallLockTimer(newState.wallLockTimer);
        }

        for (const event of events) {
          if (event.type === "jump") {
            speak("jump");
            const t = Date.now();
            jumpTimes.current = jumpTimes.current
              .filter((time) => t - time < 6000)
              .concat(t);
            if (jumpTimes.current.length >= 3) {
              jumpTimes.current = [];
              mood.current = "idle";
              speak("idle");
            }
          }
          if (event.type === "wallJump") {
            speak("wallJump");
          }
          if (event.type === "land") {
            speak("land");
          }
        }

        accumulator -= FIXED_DT;
      }

      input.current.endFrame();

      // Apply position and transform to DOM
      applyPos();

      // Update React animation state
      updateAnimationFromPhysics();

      rafId.current = raf(step);
    }

    rafId.current = raf(step);

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", collectObstacles);
      document.removeEventListener("keydown", onDocKeyDown);
      document.removeEventListener("keyup", onDocKeyUp);
      document.removeEventListener("mousemove", onMouseMove);
      if (rafId.current) cancelRaf(rafId.current);
      if (moveRaf.current) cancelRaf(moveRaf.current);
      timers.current.forEach(clearTimeout);
      clearTimeout(speechTimer.current);
      clearTimeout(clickTimer.current);
      clearTimeout(chatterTimer.current);
      clearTimeout(idleTimer.current);
      clearTimeout(sleepTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setPetState]);

  const handlers = {
    onKeyDown(event) {
      const key = event.key;
      // Feed the input module so physics can read jump/move/crawl state.
      // Jumps come only from the physics loop, not from this handler.
      input.current?.onKeyDown(event);
      if (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowDown") {
        event.preventDefault();
        keys.current.add(key);
        resetActivity();
      } else if (key === "ArrowUp" || key === " ") {
        event.preventDefault();
        resetActivity();
      } else if (key === "Escape") {
        event.currentTarget.blur();
      }
    },
    onKeyUp(event) {
      keys.current.delete(event.key);
    },

    onClick() {
      resetActivity();
      if (petRef.current && petRef.current.focus) {
        petRef.current.focus({ preventScroll: true });
      }
      clicks.current += 1;
      clearTimeout(clickTimer.current);
      clickTimer.current = setTimeout(() => {
        clicks.current = 0;
      }, 900);
      poke();
      speak("click");
      mood.current = "happy";

      if (clicks.current >= 3) {
        clicks.current = 0;
        lock(1400);
        setAnim("laugh");
        settle(1400);
      } else {
        lock(650);
        setAnim("happy");
        settle(650);
      }
    },
    onMouseEnter() {
      hovering.current = true;
      resetActivity();
      if (isLocked()) return;
      setAnim("wave");
    },
    onMouseLeave() {
      hovering.current = false;
      if (isLocked()) return;
      setAnim(moodAnimation());
    },
  };

  return {
    animation,
    face,
    speech,
    handlers,
    petState,
    wallSide,
    wallGraceTimer,
    wallLockTimer,
  };
}
