(function () {
  "use strict";

  if (typeof document === "undefined") return;

  // Frame layout for images/pet/sheet_1_reactions.png (8 cols x 4 rows)
  // and images/pet/sheet_2_actions.png (8 cols x 1 row). Cell = 128px.
  var FRAMES = {
    idle:       ["reactions", [[0, 0], [0, 1]], 900],
    wave:       ["reactions", [[0, 2], [0, 3]], 320],
    pointRight: ["reactions", [[0, 4]], 1000],
    pointLeft:  ["reactions", [[0, 5]], 1000],
    sleepy:     ["reactions", [[0, 6]], 1000],
    wake:       ["reactions", [[0, 7]], 1000],
    happy:      ["reactions", [[1, 0]], 1000],
    laugh:      ["reactions", [[1, 1], [1, 2]], 150],
    surprised:  ["reactions", [[1, 3]], 1000],
    dance:      ["reactions", [[1, 4], [1, 5]], 240],
    shy:        ["reactions", [[1, 6]], 1000],
    angry:      ["reactions", [[1, 7]], 1000],
    arms:       ["reactions", [[2, 0]], 1000],
    cry:        ["reactions", [[2, 1]], 1000],
    thumbs:     ["reactions", [[2, 2]], 1000],
    neutral:    ["reactions", [[2, 3]], 1000],
    sleep:      ["reactions", [[3, 1]], 900],
    walk:       ["actions", [[0, 0], [0, 1], [0, 2], [0, 3],
                            [0, 4], [0, 5], [0, 6], [0, 7]], 130]
  };

  var reduceMotion = false;
  if (window.matchMedia) {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function init() {
    var pet = document.getElementById("pet");
    if (!pet) {
      pet = document.createElement("div");
      pet.id = "pet";
      pet.className = "pet";
      pet.setAttribute("role", "button");
      pet.setAttribute("tabindex", "0");
      pet.setAttribute("aria-label", "Pixel buddy - click me!");
      pet.innerHTML = '<div class="pet-sprite"></div>';
      document.body.appendChild(pet);
    }
    var sprite = pet.querySelector(".pet-sprite") || pet;

    var state = {
      current: "",
      lockUntil: 0,
      sleeping: false,
      hovering: false,
      clicks: 0
    };

    var animTimer = null;
    var idleTimer = null;
    var sleepTimer = null;
    var clickTimer = null;
    var walkTimer = null;
    var lastSheet = "reactions";
    var lastRc = [0, 0];
    var lastEvent = null;
    var moveRaf = null;

    function cellSize() {
      return pet.clientHeight || 128;
    }

    function showFrame(sheet, rc) {
      lastSheet = sheet;
      lastRc = rc;
      pet.dataset.sheet = sheet;
      var c = cellSize();
      sprite.style.backgroundPosition = (-rc[1] * c) + "px " + (-rc[0] * c) + "px";
    }

    function stopAnim() {
      if (animTimer) {
        clearInterval(animTimer);
        animTimer = null;
      }
    }

    function setState(name) {
      var def = FRAMES[name];
      if (!def) return;
      var sheet = def[0];
      var frames = def[1];
      var speed = def[2] || 500;

      if (state.current === name && (animTimer || frames.length === 1)) return;

      state.current = name;
      pet.dataset.state = name;
      stopAnim();
      showFrame(sheet, frames[0]);

      if (frames.length > 1 && !reduceMotion) {
        var i = 1;
        animTimer = setInterval(function () {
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
      setState("idle");
    }

    function wake() {
      if (!state.sleeping) return;
      state.sleeping = false;
      lock(650);
      setState("wake");
      setTimeout(function () {
        if (isLocked()) return;
        if (state.hovering) setState("wave");
        else goIdle();
      }, 650);
    }

    function resetActivity() {
      clearTimeout(idleTimer);
      clearTimeout(sleepTimer);
      wake();

      idleTimer = setTimeout(function () {
        if (!isLocked() && !state.hovering && !state.sleeping) {
          setState("sleepy");
        }
      }, 12000);

      sleepTimer = setTimeout(function () {
        if (!isLocked() && !state.hovering) {
          state.sleeping = true;
          setState("sleep");
        }
      }, 20000);
    }

    function startWalk(face) {
      pet.dataset.face = face;
      setState("walk");
      clearTimeout(walkTimer);
      walkTimer = setTimeout(function () {
        if (!isLocked() && !state.hovering) {
          goIdle();
        }
      }, 700);
    }

    function handleMove() {
      var e = lastEvent;
      if (!e) return;

      resetActivity();
      if (isLocked() || state.hovering) return;

      var rect = pet.getBoundingClientRect();
      var w = rect.width || 128;
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var dx = e.clientX - cx;
      var dy = e.clientY - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < w * 0.9) {
        clearTimeout(walkTimer);
        pet.dataset.face = "right";
        setState("surprised");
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
      setTimeout(function () {
        pet.classList.remove("is-poked");
      }, 340);
    }

    function settleAfterLock(delay) {
      setTimeout(function () {
        if (isLocked()) return;
        if (state.hovering) setState("wave");
        else goIdle();
      }, delay);
    }

    function reactToClick() {
      resetActivity();
      state.clicks += 1;
      clearTimeout(clickTimer);
      clickTimer = setTimeout(function () {
        state.clicks = 0;
      }, 900);
      pokeAnimation();

      if (state.clicks >= 3) {
        state.clicks = 0;
        lock(1400);
        setState("laugh");
        settleAfterLock(1400);
      } else {
        lock(650);
        setState("happy");
        settleAfterLock(650);
      }
    }

    pet.addEventListener("mouseenter", function () {
      state.hovering = true;
      resetActivity();
      clearTimeout(walkTimer);
      if (isLocked()) return;
      setState("wave");
    });

    pet.addEventListener("mouseleave", function () {
      state.hovering = false;
      if (isLocked()) return;
      goIdle();
    });

    pet.addEventListener("click", reactToClick);

    pet.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        reactToClick();
      }
    });

    document.addEventListener("mousemove", function (e) {
      lastEvent = e;
      if (moveRaf) return;
      moveRaf = window.requestAnimationFrame(function () {
        moveRaf = null;
        handleMove();
      });
    }, { passive: true });

    document.addEventListener("keydown", resetActivity, { passive: true });

    window.addEventListener("resize", function () {
      showFrame(lastSheet, lastRc);
    });

    setState("idle");
    resetActivity();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
