import { useCallback, useEffect, useRef, useState } from "react";
import { MOOD_ANIMATION } from "../lib/petFrames.js";
import { pickPhrase } from "../lib/petSpeech.js";

const GRAVITY = 0.20;
const JUMP_V = -13;
const WALK_SPEED = 15;
const FLOOR_GAP = 12;
const OBSTACLE_SELECTOR =
  "main section, main footer, .panel, .card, .report-card, .analysis-card";

const raf =
  typeof window !== "undefined" && window.requestAnimationFrame
    ? window.requestAnimationFrame.bind(window)
    : (cb) => setTimeout(cb, 16);
const cancelRaf =
  typeof window !== "undefined" && window.cancelAnimationFrame
    ? window.cancelAnimationFrame.bind(window)
    : clearTimeout;

export default function usePetEngine(petRef) {
  const [animation, setAnimation] = useState("idle");
  const [face, setFaceState] = useState("right");
  const [speech, setSpeech] = useState(null);

  const animRef = useRef("idle");
  const faceRef = useRef("right");
  const pos = useRef({ x: 0, y: 0 });
  const vel = useRef({ y: 0 });
  const grounded = useRef(true);
  const keys = useRef(new Set());
  const obstacles = useRef([]);
  const size = useRef({ w: 128, h: 128 });
  const rafId = useRef(null);
  const moveRaf = useRef(null);
  const lockUntil = useRef(0);
  const hovering = useRef(false);
  const sleeping = useRef(false);
  const mood = useRef("idle");
  const clicks = useRef(0);
  const jumpTimes = useRef([]);
  const lastMouse = useRef(null);
  const bumpAt = useRef(0);
  const speechTimer = useRef(null);
  const clickTimer = useRef(null);
  const chatterTimer = useRef(null);
  const idleTimer = useRef(null);
  const sleepTimer = useRef(null);
  const timers = useRef(new Set());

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

  const setFace = useCallback((next) => {
    if (faceRef.current === next) return;
    faceRef.current = next;
    setFaceState(next);
  }, []);

  const applyPos = useCallback(() => {
    const el = petRef.current;
    if (!el) return;
    el.style.left = `${Math.round(pos.current.x)}px`;
    el.style.top = `${Math.round(pos.current.y)}px`;
  }, [petRef]);

  const speak = useCallback(
    (event) => {
      const text = pickPhrase(event);
      if (!text) return;
      const align =
        pos.current.x + size.current.w / 2 > window.innerWidth / 2
          ? "right"
          : "left";
      setSpeech({ text, align });
      clearTimeout(speechTimer.current);
      speechTimer.current = later(() => setSpeech(null), 2600);
    },
    [later],
  );

  const collectObstacles = useCallback(() => {
    obstacles.current = [...document.querySelectorAll(OBSTACLE_SELECTOR)]
      .map((node) => node.getBoundingClientRect())
      .filter(
        (rect) =>
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > 0 &&
          rect.top < window.innerHeight,
      );
  }, []);

  const bump = useCallback(() => {
    const t = Date.now();
    if (t - bumpAt.current < 800) return;
    bumpAt.current = t;
    mood.current = "grumpy";
    setAnim("angry");
    speak("bump");
    later(() => {
      if (mood.current !== "grumpy") return;
      mood.current = "idle";
      if (!isLocked()) setAnim(moodAnimation());
    }, 2000);
  }, [later, setAnim, speak]);

  function step() {
    rafId.current = null;
    const el = petRef.current;
    if (!el) return;

    const { w, h } = size.current;
    const floor = window.innerHeight - h - FLOOR_GAP;
    const pressed = keys.current;
    const dir = pressed.has("ArrowRight")
      ? 1
      : pressed.has("ArrowLeft")
        ? -1
        : 0;
    let moving = false;

    if (dir !== 0) {
      const nextX = Math.max(
        0,
        Math.min(window.innerWidth - w, pos.current.x + dir * WALK_SPEED),
      );
      const blocked = obstacles.current.some((o) => {
        const overlapsX = o.left < nextX + w - 6 && o.right > nextX + 6;
        if (!overlapsX) return false;
        const crossesTop =
          pos.current.y + h > o.top + 2 && pos.current.y < o.top;
        const crossesBottom =
          pos.current.y < o.bottom - 2 && pos.current.y + h > o.bottom;
        return crossesTop || crossesBottom;
      });
      if (blocked && nextX !== pos.current.x) {
        bump();
      } else {
        pos.current.x = nextX;
        moving = true;
        setFace(dir > 0 ? "right" : "left");
      }
    }

    let vy = vel.current.y;
    if (!grounded.current) vy += GRAVITY;
    let nextY = pos.current.y + vy;
    let onGround = false;

    if (vy >= 0) {
      for (const o of obstacles.current) {
        const overlapX =
          pos.current.x + w - 8 > o.left && pos.current.x + 8 < o.right;
        if (!overlapX) continue;
        const prevBottom = pos.current.y + h;
        if (prevBottom <= o.top + 1 && nextY + h >= o.top) {
          nextY = o.top - h;
          vy = 0;
          onGround = true;
          break;
        }
      }
    } else {
      for (const o of obstacles.current) {
        const overlapX =
          pos.current.x + w - 8 > o.left && pos.current.x + 8 < o.right;
        if (!overlapX) continue;
        if (pos.current.y >= o.bottom - 1 && nextY <= o.bottom) {
          nextY = o.bottom;
          vy = 0;
          break;
        }
      }
    }

    if (!onGround && vy >= 0 && nextY + h >= floor) {
      nextY = floor;
      vy = 0;
      onGround = true;
    }

    grounded.current = onGround;
    vel.current.y = vy;
    pos.current.y = nextY;
    applyPos();

    if (moving) setAnim("walk");
    else if (onGround && !isLocked()) setAnim(moodAnimation());

    if (!onGround || pressed.size > 0) {
      rafId.current = raf(step);
    }
  }

  function startLoop() {
    if (rafId.current) return;
    rafId.current = raf(step);
  }

  function jump() {
    if (!grounded.current) return;
    collectObstacles();
    grounded.current = false;
    vel.current.y = JUMP_V;
    setAnim("surprised");
    speak("jump");

    const t = Date.now();
    jumpTimes.current = jumpTimes.current
      .filter((time) => t - time < 6000)
      .concat(t);
    if (jumpTimes.current.length >= 3) {
      jumpTimes.current = [];
      mood.current = "excited";
      speak("excited");
      later(() => {
        if (mood.current === "excited") mood.current = "idle";
      }, 3000);
    }
    startLoop();
  }

  const wake = useCallback(() => {
    if (!sleeping.current) return;
    sleeping.current = false;
    lock(650);
    setAnim("wake");
    later(() => {
      if (isLocked()) return;
      setAnim(hovering.current ? "wave" : moodAnimation());
    }, 650);
  }, [later, setAnim]);

  const resetActivity = useCallback(() => {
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

  const handleMove = useCallback(() => {
    const event = lastMouse.current;
    if (!event) return;
    resetActivity();
    if (
      isLocked() ||
      hovering.current ||
      !grounded.current ||
      keys.current.size
    )
      return;

    const cx = pos.current.x + size.current.w / 2;
    const cy = pos.current.y + size.current.h / 2;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const w = size.current.w;

    setFace(dx >= 0 ? "right" : "left");

    if (dist < w * 0.9) {
      mood.current = "curious";
      setAnim("surprised");
      return;
    }
    if (dist < w * 2.4 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      setAnim(dx > 0 ? "pointRight" : "pointLeft");
      return;
    }
    if (mood.current === "curious") mood.current = "idle";
    setAnim(moodAnimation());
  }, [resetActivity, setAnim, setFace]);

  useEffect(() => {
    const el = petRef.current;
    if (!el) return undefined;
    const pendingTimers = timers.current;

    const measure = () => {
      size.current = { w: el.clientWidth || 128, h: el.clientHeight || 128 };
    };
    measure();
    pos.current = {
      x: Math.max(0, window.innerWidth - size.current.w - 24),
      y: Math.max(0, window.innerHeight - size.current.h - FLOOR_GAP),
    };
    applyPos();

    const onResize = () => {
      measure();
      pos.current.x = Math.min(
        pos.current.x,
        Math.max(0, window.innerWidth - size.current.w),
      );
      pos.current.y = Math.min(
        pos.current.y,
        Math.max(0, window.innerHeight - size.current.h - FLOOR_GAP),
      );
      applyPos();
    };

    const onMouseMove = (event) => {
      lastMouse.current = event;
      if (moveRaf.current) return;
      moveRaf.current = raf(() => {
        moveRaf.current = null;
        handleMove();
      });
    };

    const onDocKey = () => resetActivity();

    window.addEventListener("resize", onResize);
    document.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("keydown", onDocKey, { passive: true });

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

    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("keydown", onDocKey);
      if (rafId.current) cancelRaf(rafId.current);
      if (moveRaf.current) cancelRaf(moveRaf.current);
      pendingTimers.forEach(clearTimeout);
      clearTimeout(speechTimer.current);
      clearTimeout(clickTimer.current);
      clearTimeout(chatterTimer.current);
      clearTimeout(idleTimer.current);
      clearTimeout(sleepTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlers = {
    onKeyDown(event) {
      const key = event.key;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        event.preventDefault();
        keys.current.add(key);
        resetActivity();
        startLoop();
      } else if (key === "ArrowUp" || key === " ") {
        event.preventDefault();
        resetActivity();
        jump();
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

  return { animation, face, speech, handlers };
}
