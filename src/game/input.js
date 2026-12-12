// Desktop keyboard input with key-edge detection.
// Keys: ArrowLeft, ArrowRight, Space, ArrowUp, W
// Pure module — no React, no DOM dependencies beyond the event object.

const JUMP_KEYS = new Set([" ", "arrowup", "w"]);

export function createInput() {
  const state = {
    left: false,
    right: false,
    jump: false,
    jumpPressed: false, // true for one frame after key-down edge
    jumpReleased: false, // true for one frame after key-up edge
    crawling: false, // crawl mode (ArrowDown)
  };

  return {
    // Snapshot of current input state (edges reset by endFrame())
    get() {
      return {
        left: state.left,
        right: state.right,
        jump: state.jump,
        jumpPressed: state.jumpPressed,
        jumpReleased: state.jumpReleased,
        crawling: state.crawling,
      };
    },

    onKeyDown(event) {
      const key = event.key.toLowerCase();
      if (key === "arrowleft") {
        state.left = true;
      } else if (key === "arrowright") {
        state.right = true;
      } else if (key === "arrowdown") {
        state.crawling = true;
      } else if (JUMP_KEYS.has(key)) {
        if (!state.jump) state.jumpPressed = true;
        state.jump = true;
      }
    },

    onKeyUp(event) {
      const key = event.key.toLowerCase();
      if (key === "arrowleft") {
        state.left = false;
      } else if (key === "arrowright") {
        state.right = false;
      } else if (key === "arrowdown") {
        state.crawling = false;
      } else if (JUMP_KEYS.has(key)) {
        state.jumpReleased = true;
        state.jump = false;
      }
    },

    // Call at the end of each frame to clear edge flags
    endFrame() {
      state.jumpPressed = false;
      state.jumpReleased = false;
    },
  };
}
