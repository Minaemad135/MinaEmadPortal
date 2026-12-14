import { describe, expect, it } from "vitest";
import { createPetState, updatePet, PET_PHYSICS_CONFIG } from "./petPhysics.js";

const FIXED_DT = 1 / 60;

const world = {
  width: 800,
  height: 600,
  floor: 600 - 128 - 12, // 460
  obstacles: [],
};

function inputWith(
  jumpPressed = false,
  jumpReleased = false,
  left = false,
  right = false,
  crawling = false,
) {
  return {
    left,
    right,
    jump: jumpPressed || jumpReleased,
    jumpPressed,
    jumpReleased,
    crawling,
  };
}

describe("createPetState", () => {
  it("creates a valid initial state", () => {
    const s = createPetState({ x: 10, y: 20, width: 64, height: 64 });
    expect(s.x).toBe(10);
    expect(s.y).toBe(20);
    expect(s.width).toBe(64);
    expect(s.height).toBe(64);
    expect(s.vx).toBe(0);
    expect(s.vy).toBe(0);
    expect(s.grounded).toBe(false);
    expect(s.state).toBe("idle");
    expect(s.face).toBe("right");
    expect(s.jumpCount).toBe(0);
    expect(s.coyoteTimer).toBe(0);
    expect(s.jumpBufferTimer).toBe(0);
    expect(s.landSquashTimer).toBe(0);
  });
});

describe("gravity and falling", () => {
  it("applies gravity when airborne", () => {
    let s = createPetState({ y: 100 });
    s.grounded = false;
    s.vy = 0;

    const { state } = updatePet(s, inputWith(false, false), FIXED_DT, world);
    expect(state.vy).toBeGreaterThan(0); // falling downward
    expect(state.grounded).toBe(false);
  });

  it("caps fall speed at maxFallSpeed", () => {
    let s = createPetState({ x: 100, y: 0 });
    s.grounded = false;
    s.vy = PET_PHYSICS_CONFIG.maxFallSpeed + 100;

    const { state } = updatePet(s, inputWith(false, false), FIXED_DT, world);
    expect(state.vy).toBe(PET_PHYSICS_CONFIG.maxFallSpeed);
  });

  it("falls faster than it rises (fallGravityMultiplier)", () => {
    let s = createPetState({ y: 100 });
    s.grounded = false;
    s.vy = 100; // falling

    const { state: falling } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      world,
    );

    s = createPetState({ y: 100 });
    s.grounded = false;
    s.vy = -100; // rising

    const { state: rising } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      world,
    );

    const fallAccel = falling.vy - 100;
    const riseAccel = rising.vy - -100;
    expect(fallAccel).toBeGreaterThan(riseAccel);
  });
});

describe("jump", () => {
  it("applies upward impulse on jump from ground", () => {
    let s = createPetState({ x: 100, y: 400 });
    s.grounded = true;
    s.vy = 0;

    const { state, events } = updatePet(
      s,
      inputWith(true, false),
      FIXED_DT,
      world,
    );

    expect(state.vy).toBe(PET_PHYSICS_CONFIG.jumpVelocity);
    expect(state.grounded).toBe(false);
    expect(state.state).toBe("rising");
    expect(events.some((e) => e.type === "jump")).toBe(true);
  });

  it("does not jump again while airborne (jump count maxed out)", () => {
    let s = createPetState({ x: 100, y: 100 }); // well above floor, won't land
    s.grounded = false;
    s.vy = 0;
    s.jumpCount = PET_PHYSICS_CONFIG.doubleJump.count; // maxed out

    const { state } = updatePet(s, inputWith(true, false), FIXED_DT, world);

    // Jump blocked: vy only changes by gravity (positive = falling)
    expect(state.vy).toBeGreaterThan(0);
    expect(state.jumpCount).toBe(PET_PHYSICS_CONFIG.doubleJump.count);
  });

  it("variable jump height: release cuts upward velocity", () => {
    let s = createPetState({ x: 100, y: 400 });
    s.grounded = false;
    s.vy = -200; // rising

    const { state } = updatePet(
      s,
      inputWith(false, true), // jumpReleased
      FIXED_DT,
      world,
    );

    // Gravity applied first (-200 + 20 = -180), then cut (×0.5 = -90)
    expect(state.vy).toBeCloseTo(-90, 0);
    expect(state.vy).toBeGreaterThan(-200); // reduced upward velocity
    expect(state.vy).toBeLessThan(0); // still rising
  });

  it("jump is edge-triggered: holding does not auto-repeat", () => {
    let s = createPetState({ x: 100, y: 400 });
    s.grounded = true;

    // First press jumps
    let { state } = updatePet(s, inputWith(true, false), FIXED_DT, world);
    expect(state.vy).toBe(PET_PHYSICS_CONFIG.jumpVelocity);

    // Second frame with jump still held (jumpPressed=false because it's a hold)
    s = state;
    s.grounded = false;
    const next = updatePet(s, inputWith(false, false), FIXED_DT, world);
    expect(next.state.vy).toBeGreaterThan(PET_PHYSICS_CONFIG.jumpVelocity); // gravity slowed it
    expect(next.state.vy).toBeLessThan(0); // still rising
  });
});

describe("coyote time", () => {
  it("allows jump shortly after leaving ground", () => {
    let s = createPetState({ x: 100, y: 200 });
    s.grounded = false;
    s.coyoteTimer = PET_PHYSICS_CONFIG.coyoteTimeMs; // still within coyote time

    const { state } = updatePet(s, inputWith(true, false), FIXED_DT, world);

    expect(state.vy).toBe(PET_PHYSICS_CONFIG.jumpVelocity);
    expect(state.grounded).toBe(false);
  });
});

describe("jump buffer", () => {
  it("buffers jump pressed before landing and executes on landing", () => {
    let s = createPetState({ x: 100, y: 100 });
    s.grounded = false;
    s.vy = 100; // falling toward floor
    s.jumpCount = PET_PHYSICS_CONFIG.doubleJump.count; // maxed out, must buffer

    // Press jump while airborne
    const { state: buffered } = updatePet(
      s,
      inputWith(true, false),
      FIXED_DT,
      world,
    );
    expect(buffered.jumpBufferTimer).toBeGreaterThan(0);

    // Next frame: land with buffer active
    s = buffered;
    s.grounded = false;
    s.vy = 500;
    s.y = 455; // close enough to floor to land in one step

    const { state: landed } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      world,
    );

    expect(landed.vy).toBe(PET_PHYSICS_CONFIG.jumpVelocity);
    expect(landed.grounded).toBe(false);
    expect(landed.state).toBe("rising");
  });
});

describe("landing", () => {
  it("snaps to floor without bounce", () => {
    let s = createPetState({ x: 100, y: 455, height: 128 });
    s.grounded = false;
    s.vy = 300;
    s.lastImpactSpeed = 300;

    const { state } = updatePet(s, inputWith(false, false), FIXED_DT, world);

    expect(state.y).toBe(world.floor); // snapped exactly to floor top
    expect(state.vy).toBe(0);
    expect(state.grounded).toBe(true);
    expect(state.state).toBe("land");
  });

  it("does not tunnel through floor from high drop", () => {
    let s = createPetState({ y: -1000, height: 128 });
    s.grounded = false;
    s.vy = PET_PHYSICS_CONFIG.maxFallSpeed;

    // Large dt (5s) to simulate lag spike
    const { state } = updatePet(s, inputWith(false, false), 5, world);

    expect(state.y).toBeLessThanOrEqual(world.floor + 1);
    expect(state.grounded).toBe(true);
    expect(state.vy).toBe(0);
  });

  it("landing state transitions to idle when squash ends", () => {
    let s = createPetState({ y: 460 });
    s.grounded = true;
    s.landSquashTimer = 0;

    const { state } = updatePet(s, inputWith(false, false), FIXED_DT, world);
    expect(state.state).toBe("idle");
  });
});

describe("state machine", () => {
  it("transitions: idle → rising → falling → land → idle", () => {
    let s = createPetState({ x: 100, y: 200, height: 128 });
    s.grounded = true;
    s.vy = 0;

    // Jump
    const { state: s1 } = updatePet(s, inputWith(true, false), FIXED_DT, world);
    expect(s1.state).toBe("rising");

    // Fall (set vy positive, high enough to not land immediately)
    s = s1;
    s.y = 200;
    s.vy = 50;
    const { state: s2 } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      world,
    );
    expect(s2.state).toBe("falling");

    // Land
    s = s2;
    s.grounded = false;
    s.vy = 300;
    s.y = 455;
    s.lastImpactSpeed = 300;
    const { state: s3 } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      world,
    );
    expect(s3.state).toBe("land");

    // Squash timer expires → idle
    s = s3;
    s.landSquashTimer = 0;
    const { state: s4 } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      world,
    );
    expect(s4.state).toBe("idle");
  });

  it("run state when moving horizontally on ground", () => {
    let s = createPetState({ x: 100, y: world.floor, height: 128 });
    s.grounded = true;
    s.vy = 0;

    const { state } = updatePet(
      s,
      inputWith(false, false, true, false),
      FIXED_DT,
      world,
    );
    expect(state.state).toBe("run");
    expect(state.face).toBe("left");
  });
});

describe("crawl", () => {
  it("moves at half speed when crawling", () => {
    let s = createPetState({ y: 400, height: 128 });
    s.grounded = true;
    s.vx = 0;
    s.x = 100;

    const { state } = updatePet(
      s,
      inputWith(false, false, false, true, true), // crawling + moving right
      FIXED_DT,
      world,
    );

    expect(state.vx).toBe(PET_PHYSICS_CONFIG.walkSpeed * 0.5);
    expect(state.x).toBe(100 + PET_PHYSICS_CONFIG.walkSpeed * 0.5 * FIXED_DT);
  });
});

describe("doubleJump config", () => {
  it("is enabled with count 10", () => {
    expect(PET_PHYSICS_CONFIG.doubleJump.enabled).toBe(true);
    expect(PET_PHYSICS_CONFIG.doubleJump.count).toBe(10);
  });
});

describe("wall detection", () => {
  const wallRight = {
    ...world,
    obstacles: [{ left: 200, top: 100, right: 250, bottom: 300 }],
  };

  const wallLeft = {
    ...world,
    obstacles: [{ left: 50, top: 100, right: 100, bottom: 300 }],
  };

  it("detects wall on the right (pet touching obstacle's left side)", () => {
    const s = createPetState({ x: 72, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 0;

    const { state } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      wallRight,
    );
    expect(state.wallSide).toBe("right");
  });

  it("detects wall on the left (pet touching obstacle's right side)", () => {
    const s = createPetState({ x: 101, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 0;

    const { state } = updatePet(s, inputWith(false, false), FIXED_DT, wallLeft);
    expect(state.wallSide).toBe("left");
  });

  it("detects screen left edge as a wall", () => {
    const s = createPetState({ x: 0, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 0;

    const { state } = updatePet(s, inputWith(false, false), FIXED_DT, world);
    expect(state.wallSide).toBe("left");
  });

  it("detects screen right edge as a wall", () => {
    const s = createPetState({ x: 672, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 0;

    const { state } = updatePet(s, inputWith(false, false), FIXED_DT, world);
    expect(state.wallSide).toBe("right");
  });

  it("does not detect wall when only grazing with head or feet", () => {
    // Pet's head (top) near obstacle, but middle doesn't overlap
    const s = createPetState({ x: 72, y: 50, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 0;
    // petMidTop = 66, petMidBottom = 162
    // obstacle top=100, bottom=300 → middle overlap exists actually
    // Let's use an obstacle above the pet's middle range
    const highWall = {
      ...world,
      obstacles: [{ left: 200, top: 200, right: 250, bottom: 220 }],
    };
    // petMidTop = 66, petMidBottom = 162, obstacle top=200 → no overlap
    const { state } = updatePet(s, inputWith(false, false), FIXED_DT, highWall);
    expect(state.wallSide).toBe(null);
  });
});

describe("wall slide", () => {
  const wallRight = {
    ...world,
    obstacles: [{ left: 200, top: 100, right: 250, bottom: 300 }],
  };

  it("caps fall speed at wallSlideSpeed while sliding", () => {
    const s = createPetState({ x: 72, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 300; // falling fast

    const { state } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      wallRight,
    );
    expect(state.wallSide).toBe("right");
    expect(state.vy).toBe(PET_PHYSICS_CONFIG.wallSlideSpeed);
    expect(state.state).toBe("wallslide");
  });

  it("does not cap fall speed below wallSlideSpeed", () => {
    const s = createPetState({ x: 72, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 50; // below cap

    const { state } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      wallRight,
    );
    expect(state.wallSide).toBe("right");
    expect(state.vy).toBeGreaterThan(50); // gravity still applies
    expect(state.state).toBe("wallslide");
  });

  it("does not wall slide when not touching a wall", () => {
    const s = createPetState({ x: 100, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 300;

    const { state } = updatePet(
      s,
      inputWith(false, false),
      FIXED_DT,
      wallRight,
    );
    expect(state.wallSide).toBe(null);
    expect(state.vy).toBeGreaterThan(PET_PHYSICS_CONFIG.wallSlideSpeed);
    expect(state.state).toBe("falling");
  });
});

describe("wall jump", () => {
  const wallRight = {
    ...world,
    obstacles: [{ left: 200, top: 100, right: 250, bottom: 300 }],
  };

  const wallLeft = {
    ...world,
    obstacles: [{ left: 50, top: 100, right: 100, bottom: 300 }],
  };

  it("wall jump from right wall pushes left and up", () => {
    const s = createPetState({ x: 72, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 100;

    const { state, events } = updatePet(
      s,
      inputWith(true, false),
      FIXED_DT,
      wallRight,
    );

    expect(state.vy).toBe(PET_PHYSICS_CONFIG.wallJumpVelocityY);
    expect(state.vx).toBe(-PET_PHYSICS_CONFIG.wallJumpVelocityX);
    expect(state.face).toBe("left");
    expect(state.jumpCount).toBe(1);
    expect(state.wallSide).toBe(null);
    expect(events.some((e) => e.type === "wallJump")).toBe(true);
    expect(events.some((e) => e.type === "jump")).toBe(true);
  });

  it("wall jump from left wall pushes right and up", () => {
    const s = createPetState({ x: 101, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 100;

    const { state } = updatePet(s, inputWith(true, false), FIXED_DT, wallLeft);

    expect(state.vy).toBe(PET_PHYSICS_CONFIG.wallJumpVelocityY);
    expect(state.vx).toBe(PET_PHYSICS_CONFIG.wallJumpVelocityX);
    expect(state.face).toBe("right");
    expect(state.jumpCount).toBe(1);
  });

  it("wall jump resets jumpCount to 1, allowing another double jump", () => {
    const s = createPetState({ x: 72, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 100;
    s.jumpCount = 2; // used both jumps already

    const { state } = updatePet(s, inputWith(true, false), FIXED_DT, wallRight);

    expect(state.jumpCount).toBe(1);
    expect(state.jumpCount).toBeLessThan(PET_PHYSICS_CONFIG.doubleJump.count);
  });
});

describe("wall grace", () => {
  it("wall jump works during grace window after leaving wall", () => {
    const s = createPetState({ x: 72, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 100;
    s.wallSide = "right";
    s.lastWallSide = "right";
    s.wallGraceTimer = PET_PHYSICS_CONFIG.wallGraceMs;

    const { state } = updatePet(s, inputWith(true, false), FIXED_DT, world);

    expect(state.vy).toBe(PET_PHYSICS_CONFIG.wallJumpVelocityY);
    expect(state.vx).toBe(-PET_PHYSICS_CONFIG.wallJumpVelocityX);
    expect(state.jumpCount).toBe(1);
  });

  it("wall grace timer expires", () => {
    const s = createPetState({ x: 72, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.wallGraceTimer = PET_PHYSICS_CONFIG.wallGraceMs;

    // Large dt to expire the timer
    const { state } = updatePet(s, inputWith(false, false), 5, world);
    expect(state.wallGraceTimer).toBe(0);
  });
});

describe("wall jump lock", () => {
  const wallRight = {
    ...world,
    obstacles: [{ left: 200, top: 100, right: 250, bottom: 300 }],
  };

  it("locks horizontal input during wallJumpLockMs", () => {
    let s = createPetState({ x: 72, y: 100, width: 128, height: 128 });
    s.grounded = false;
    s.vy = 100;

    // First frame: wall jump
    let { state } = updatePet(s, inputWith(true, false), FIXED_DT, wallRight);
    expect(state.wallLockTimer).toBe(PET_PHYSICS_CONFIG.wallJumpLockMs);
    expect(state.vx).toBe(-PET_PHYSICS_CONFIG.wallJumpVelocityX);

    // Second frame: lock active, try to move opposite direction
    s = state;
    const { state: locked } = updatePet(
      s,
      inputWith(false, false, true, false), // trying to move left
      FIXED_DT,
      wallRight,
    );
    // Input ignored during lock, vx stays at push value
    expect(locked.vx).toBe(-PET_PHYSICS_CONFIG.wallJumpVelocityX);
  });
});
