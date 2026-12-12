# Pet Mode — Bug Fixes & ArrowDown Crawl Plan

**Project:** MinaEmadPortal — `/Users/miha888102277/Public/Learning/MinaEmadPortal`
**Stack:** React 19 + Vite 6, Tailwind CSS v4, vitest 3, Testing Library, ESLint 9 flat config
**Goal:** Fix pet mode bugs (ArrowDown crawl, jump-over-elements sticking, abrupt jump landing) and drop the unused `extra.png` sheet.

## Current state summary

- `src/lib/petFrames.js` — frame table referencing `clean/actions.png`, `clean/reactions.png`, `clean/extra.png` (8×3 square cells, 256px; extra is 4×2)
- `src/styles/pet.css` — rules for `[data-sheet="reactions"]`, `[data-sheet="actions"]`, `[data-sheet="extra"]`
- `src/hooks/usePetEngine.js` — movement/jump/collision/mood/speech engine; constants: `GRAVITY 0.2`, `JUMP_V -13`, `WALK_SPEED 6`; physics is per-frame (no dt)
- `src/components/pet/PetSprite.jsx` — renders sheet via background-position cell math
- `src/components/Pet.jsx` — composes engine + sprite + SpeechBubble
- `src/components/Pet.test.jsx` — 27 tests pass; need new crawl/landing tests
- 27 tests pass, lint 0 errors, format clean, build green

---

## Step 1 — Drop the `extra` sheet

`src/lib/petFrames.js`:

- Remove `extra: { cols: 4, rows: 2, cellRatio: 1 }` from `SHEETS`
- Delete frame entries: `wake`, `hooray`, `shrug`, `happy`, `point`, `pointWalk`, `wave`
- Remap engine usages onto consistent sheets:
  - `wake` → `reactions [0,2]` calm
  - `happy` / `hooray` → `actions [1,2]` celebrate
  - `point` → `actions [2,6]`
  - `wave` → `actions [2,7]`
  - `shrug` → `reactions [1,6]`
- `MOOD_ANIMATION.happy` → `"laugh"` (reactions `[1,0]`)
- Fixes the silently broken hover `setAnim("wave")` which had no frame

`src/styles/pet.css`:

- Remove the `[data-sheet="extra"]` rule

Assets (optional, confirm with user):

- Delete `src/assets/pet/clean/extra.png`
- Old sheets at `src/assets/pet/` root are superseded — keep as backups unless told to delete

## Step 2 — ArrowDown = crawl

`src/hooks/usePetEngine.js`:

- Track `crawling` state (bool) when `ArrowDown` held and pet is grounded
- While crawling:
  - play `crawl` animation (`actions [2,3]`, 400ms) instead of walk/idle
  - horizontal speed = `WALK_SPEED * 0.5` while ←/→ held; crawl in place if only ↓
- On ↓ release: return to walk/mood animation
- Ensure `crawling` clears when jumping or going airborne
- No new assets needed

## Step 3 — Jump-over-elements fixes (`step()` / `jump()`)

Obstacle staleness:

- Recollect obstacles on scroll/resize and on jump start + landing (not just mount)

Horizontal blocking:

- Only block horizontal movement when grounded (or when pet's feet are below element's top), so tall elements never pin the pet mid-air
- Pet can always move over elements while airborne

Full-page wrappers (`main section`, etc.):

- If a rect fully contains the pet's bounding box, treat it as non-wall/non-ceiling; only its top edge can act as a platform

Landing tunneling:

- Pick the highest crossed top among candidates and land there (first-match-wins currently; fast falls can skip platforms)
- Recompute `grounded` when walking off a platform edge so pet falls instead of floating

Animation hygiene:

- Don't overwrite jump animation with `bump()` while airborne
- Don't re-trigger `bump()` every frame

## Step 4 — Smooth gravity / landing

Root causes: per-frame physics (frame-rate dependent), no terminal velocity, snap-to-idle landing.

`src/hooks/usePetEngine.js`:

- Convert step to delta-time (normalize to 60 fps, clamp dt)
- Add `MAX_FALL` cap (tune so apex matches current 60 Hz feel)
- Add short landing state (~120 ms, e.g. `hop` frame) with CSS squash (`scaleY`) before returning to idle
- Tune `GRAVITY` around existing value so jump height feels unchanged

## Verification

`src/components/Pet.test.jsx` additions:

- ArrowDown held → `data-state="crawl"`, speed halved, release restores mood anim
- Jump → lands back to idle with landing state
- Obstacle collision: pet not stuck, can jump onto/over page blocks (`main section`, `main footer`, `.panel`, `.card`, `.report-card`, `.analysis-card`)

Commands:

- `npm run test:run`
- `npm run lint`
- `npm run format:check`
- `npm run build`
- Quick manual check on dev server (`npm run dev`)

## Open assumptions (confirm with user)

1. Crawl speed is `WALK_SPEED * 0.5` — adjust if desired
2. Delete `extra.png` and old root sheets? (keep as backups unless told otherwise)
3. Landing squash via CSS class `scaleY` — confirm visual acceptable
