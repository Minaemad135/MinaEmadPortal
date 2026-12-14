import { useRef, useState, useEffect, useCallback } from "react";
import { FRAMES } from "../lib/petFrames.js";
import usePetEngine from "../hooks/usePetEngine.js";
import PetSprite from "./pet/PetSprite.jsx";
import SpeechBubble from "./pet/SpeechBubble.jsx";
import "../styles/pet.css";

export default function Pet() {
  const petRef = useRef(null);
  const [dust, setDust] = useState({ x: 0, show: false });
  const [prevState, setPrevState] = useState("idle");
  const [debug, setDebug] = useState(false);
  const {
    animation,
    face,
    speech,
    handlers,
    petState,
    wallSide,
    wallGraceTimer,
    wallLockTimer,
  } = usePetEngine(petRef);
  const sheet = (FRAMES[animation] || FRAMES.idle)[0];

  const triggerDust = useCallback(() => {
    if (!petRef.current) return;
    const rect = petRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    setDust({ x: cx - rect.left, show: true });
    setTimeout(() => setDust({ x: cx - rect.left, show: false }), 220);
  }, [petRef]);

  // Dust on takeoff (idle/run → rising) and landing (falling → land)
  useEffect(() => {
    const tookOff =
      (prevState === "idle" || prevState === "run") && petState === "rising";
    const justLanded = prevState === "falling" && petState === "land";
    if (tookOff || justLanded) triggerDust();
    setPrevState(petState);
  }, [petState, prevState, triggerDust]);

  // F3 debug overlay (development only)
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const onKeyDown = (event) => {
      if (event.key === "F3") {
        event.preventDefault();
        setDebug((d) => !d);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      ref={petRef}
      id="pet"
      className="pet"
      role="button"
      tabIndex={0}
      aria-label="Pixel buddy. Arrow keys move me, Space jumps, Escape lets go."
      data-sheet={sheet}
      data-face={face}
      data-state={animation}
      {...handlers}
    >
      <SpeechBubble
        message={speech ? speech.text : ""}
        align={speech ? speech.align : "left"}
      />
      <PetSprite animation={animation} />
      {dust.show && (
        <div
          className="pet-dust"
          style={{ left: `${dust.x}px`, bottom: "-4px" }}
        >
          <div className="pet-dust__particle" />
          <div
            className="pet-dust__particle"
            style={{ animationDelay: "40ms" }}
          />
          <div
            className="pet-dust__particle"
            style={{ animationDelay: "80ms" }}
          />
        </div>
      )}
      {debug && (
        <div className="pet-debug">
          <div>state: {petState}</div>
          <div>face: {face}</div>
          <div>anim: {animation}</div>
          <div>wallSide: {wallSide ?? "-"}</div>
          <div>wallGrace: {wallGraceTimer}</div>
          <div>wallLock: {wallLockTimer}</div>
        </div>
      )}
    </div>
  );
}
