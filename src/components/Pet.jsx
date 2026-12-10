import { useRef } from "react";
import { FRAMES } from "../lib/petFrames.js";
import usePetEngine from "../hooks/usePetEngine.js";
import PetSprite from "./pet/PetSprite.jsx";
import SpeechBubble from "./pet/SpeechBubble.jsx";
import "../styles/pet.css";

export default function Pet() {
  const petRef = useRef(null);
  const { animation, face, speech, handlers } = usePetEngine(petRef);
  const sheet = (FRAMES[animation] || FRAMES.idle)[0];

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
    </div>
  );
}
