// Pure physics module for the 2D pet character.
// All functions are testable without React or the DOM.
// Units: pixels and seconds.
//
// Note: `floor` in the world object is the pet's TOP position when it rests
// on the floor. The pet's feet are at floor + height.

export const PET_PHYSICS_CONFIG = {
  // Gravity in px/s² (applied while airborne)
  gravity: 1200,
  // Falling gravity multiplier. Above 1 so the fall is faster than the rise.
  fallGravityMultiplier: 1.5,
  // Initial upward jump speed in px/s (negative = up).
  // Peak height ≈ jumpVelocity² / (2 * gravity) ≈ 162px.
  jumpVelocity: -540,
  // Terminal fall speed in px/s
  maxFallSpeed: 800,
  // Near the apex (|vy| below this), use reduced gravity for a short hang
  apexHangThreshold: 60,
  apexHangGravityMultiplier: 0.5,
  // Releasing jump while rising multiplies upward speed by this
  jumpCutFactor: 0.5,
  // Coyote time: ms after walking off a ledge when a jump is still allowed
  coyoteTimeMs: 100,
  // Jump buffer: ms a jump press is remembered before landing
  jumpBufferTimeMs: 100,
  // Landing squash duration in ms
  landSquashDurationMs: 220,
  // Only squash if impact speed (px/s) is above this
  landSquashMinImpactSpeed: 200,
  // Horizontal walk speed in px/s
  walkSpeed: 600,
  // Double jump: disabled for now. count = total jumps allowed in the air.
  doubleJump: { enabled: true, count: 10 },
};

// Must match FLOOR_GAP in usePetEngine.js
const FLOOR_GAP = 12;

// ----------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------

// The full-screen wrapper rect is not a platform.
function isFullScreenWrapper(obs, sw, sh) {
  return (
    obs.left <= 2 && obs.top <= 2 && obs.right >= sw - 2 && obs.bottom >= sh - 2
  );
}

// Horizontal overlap with a small inset so the pet doesn't catch on corners.
function overlapsX(s, pw, obs) {
  return s.x + pw - 8 > obs.left && s.x + 8 < obs.right;
}

// True if something is directly under the pet's feet (floor or platform).
function isSupported(s, obstacles, floorY, pw, ph, sw, sh) {
  if (s.y >= floorY - 0.5) return true;
  const feet = s.y + ph;
  return obstacles.some(
    (obs) =>
      !isFullScreenWrapper(obs, sw, sh) &&
      Math.abs(feet - obs.top) <= 1 &&
      overlapsX(s, pw, obs),
  );
}

// ----------------------------------------------------------------
// State creation
// ----------------------------------------------------------------

export function createPetState({
  x = 0,
  y = 0,
  width = 128,
  height = 128,
} = {}) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    width,
    height,
    grounded: false,
    state: "idle", // idle | run | rising | falling | land
    face: "right",
    jumpCount: 0,
    coyoteTimer: 0, // ms left to jump after leaving a ledge
    jumpBufferTimer: 0, // ms left for a buffered jump press
    landSquashTimer: 0, // ms left on the landing squash
  };
}

// ----------------------------------------------------------------
// Pure physics update
// ----------------------------------------------------------------

// Advances the pet by dt seconds. Pure: same inputs give same outputs.
// Returns { state, events }. Events: "jump", "land" (with impactSpeed).
export function updatePet(state, input, dt, world) {
  const cfg = PET_PHYSICS_CONFIG;
  const s = { ...state };
  const events = [];

  const { width: sw, height: sh, obstacles = [], floor } = world;
  const { width: pw, height: ph } = s;
  const floorY = floor !== undefined ? floor : sh - ph - FLOOR_GAP;

  const wasGrounded = s.grounded;

  // --- Timers (dt seconds -> ms) ---
  const ms = dt * 1000;
  s.coyoteTimer = Math.max(0, s.coyoteTimer - ms);
  s.jumpBufferTimer = Math.max(0, s.jumpBufferTimer - ms);
  s.landSquashTimer = Math.max(0, s.landSquashTimer - ms);

  let onGround = s.grounded;

  // --- Walked off a ledge: stop being grounded, start coyote window ---
  if (onGround && !isSupported(s, obstacles, floorY, pw, ph, sw, sh)) {
    onGround = false;
    s.coyoteTimer = cfg.coyoteTimeMs;
  }

  let vy = onGround ? 0 : s.vy;
  let impactSpeed = 0; // downward speed at the moment of contact

  // --- Gravity (airborne only) ---
  if (!onGround) {
    let mult = 1;
    if (vy > 0) {
      mult = cfg.fallGravityMultiplier;
    } else if (vy < 0 && Math.abs(vy) < cfg.apexHangThreshold) {
      mult = cfg.apexHangGravityMultiplier;
    }
    vy += cfg.gravity * mult * dt;
    if (vy > cfg.maxFallSpeed) vy = cfg.maxFallSpeed;
  }

  let nextY = s.y + vy * dt;

  // --- Vertical collision: obstacles ---
  if (vy >= 0) {
    // Falling: find the highest platform we pass through this step
    let landOn = null;
    for (const obs of obstacles) {
      if (isFullScreenWrapper(obs, sw, sh)) continue;
      if (obs.top > floorY + ph) continue; // below the floor line
      if (!overlapsX(s, pw, obs)) continue;
      const prevBottom = s.y + ph;
      if (prevBottom <= obs.top + 1 && nextY + ph >= obs.top) {
        if (!landOn || obs.top < landOn.top) landOn = obs;
      }
    }
    if (landOn && !onGround) {
      nextY = landOn.top - ph;
      impactSpeed = vy; // capture BEFORE zeroing
      vy = 0;
      onGround = true;
    }
  } else {
    // Rising: bump head on platform bottoms
    for (const obs of obstacles) {
      if (isFullScreenWrapper(obs, sw, sh)) continue;
      if (!overlapsX(s, pw, obs)) continue;
      if (s.y >= obs.bottom - 1 && nextY <= obs.bottom) {
        nextY = obs.bottom;
        vy = 0;
        break;
      }
    }
  }

  // --- Vertical collision: floor ---
  // floorY is the pet's top when resting on the floor, so compare nextY to it.
  if (!onGround && vy >= 0 && nextY >= floorY) {
    nextY = floorY;
    impactSpeed = Math.max(impactSpeed, vy); // capture BEFORE zeroing
    vy = 0;
    onGround = true;
  }

  // --- Landing event ---
  const justLanded = !wasGrounded && onGround;
  if (justLanded && impactSpeed > cfg.landSquashMinImpactSpeed) {
    events.push({ type: "land", impactSpeed });
    s.landSquashTimer = cfg.landSquashDurationMs;
  }

  // --- Jump input (press edge only) ---
  const dj = cfg.doubleJump;
  const maxJumps = dj.enabled ? dj.count : 1;
  const canJump =
    onGround || s.coyoteTimer > 0 || (dj.enabled && s.jumpCount < maxJumps);

  if (input.jumpPressed) {
    if (canJump && s.jumpCount < maxJumps) {
      vy = cfg.jumpVelocity;
      onGround = false;
      s.coyoteTimer = 0;
      s.jumpCount += 1;
      events.push({ type: "jump" });
    } else {
      s.jumpBufferTimer = cfg.jumpBufferTimeMs;
    }
  }

  // Buffered jump fires on landing (skip if a fresh press already jumped)
  if (justLanded && s.jumpBufferTimer > 0 && !input.jumpPressed) {
    s.jumpBufferTimer = 0;
    vy = cfg.jumpVelocity;
    onGround = false;
    s.jumpCount += 1;
    events.push({ type: "jump" });
  }

  // --- Variable jump height: release while rising cuts speed ---
  if (input.jumpReleased && !onGround && vy < 0) {
    vy *= cfg.jumpCutFactor;
  }

  // --- Horizontal movement (separate from vertical) ---
  let vx = 0;
  let moveSpeed = cfg.walkSpeed;
  if (input.crawling) moveSpeed *= 0.5;
  if (input.left) vx = -moveSpeed;
  if (input.right) vx = moveSpeed;
  let nextX = s.x + vx * dt;
  nextX = Math.max(0, Math.min(sw - pw, nextX));

  // --- Write back ---
  s.x = nextX;
  s.y = nextY;
  s.vx = vx;
  s.vy = vy;
  s.grounded = onGround;

  // --- State machine ---
  if (onGround) {
    if (s.landSquashTimer > 0) s.state = "land";
    else if (input.left || input.right) s.state = "run";
    else s.state = "idle";
    s.jumpCount = 0;
  } else {
    s.state = vy < 0 ? "rising" : "falling";
  }

  // --- Facing: changes only when walking ---
  if (input.left) s.face = "left";
  if (input.right) s.face = "right";

  return { state: s, events };
}
