// Boot and the one loop: the game starts straight in play — no title screen stands between
// the player and the marsh — input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between three screens: play, paused and game over (or the win panel).
//
// ?seed=N fixes the marsh. ?shot=cover|night|craft|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_ATTACK, ACTION_BUILD, ACTION_CRAFT, ACTION_INTERACT, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** The mouse in field space, for aiming swings and placing builds. */
function fieldMouse(input) {
  const mouse = input.mouse();
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const scale = renderer.view.scale;
  return {
    x: (mouse.x * ratio - renderer.view.x) / scale,
    y: (mouse.y * ratio - renderer.view.y) / scale,
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  // A staged scene may frame one region (craft menu, night siege, win panel) instead of
  // the whole marsh; the zoom is the renderer's own camera, not an edited image.
  if (scene.zoom) renderer.setZoom(scene.zoom);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, canvas);
  let screen = SCREEN_PLAY;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Day 1 — gather before dusk.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won ? `You survived all 7 nights. Score ${world.state.score}.` : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const number = input.takeNumber();
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_INTERACT) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if ((actions & ACTION_INTERACT) && (screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_CRAFT) {
      world.state.craftOpen = !world.state.craftOpen;
      world.state.buildOpen = false;
    } else if (actions & ACTION_BUILD) {
      world.state.buildOpen = !world.state.buildOpen;
      world.state.craftOpen = false;
    }
    if (number >= 1 && number <= 9) {
      if (world.state.craftOpen) world.craftRecipe(number);
      else if (world.state.buildOpen) {
        const def = ['campfire', 'shelter', 'palisade', 'lantern', 'rack', 'tidetrap', 'kiln', 'spikes', 'lookout'][number - 1];
        if (def) {
          const aim = fieldMouse(input);
          world.placeBuild(def, aim.x, aim.y);
        }
      } else if (number === 7) world.eatMeal();
    }
    // The world's own step also reads the one-shot flags; pass what is left of them.
    pendingActions = actions & (ACTION_ATTACK | ACTION_INTERACT);
  }

  let pendingActions = 0;

  function step() {
    const move = input.direction();
    const aim = fieldMouse(input);
    const events = world.step(STEP, move, input.sprinting(), aim, pendingActions);
    pendingActions = 0;
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_WIN) endGame(true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting hounds hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('TIDEGLASS. Day 1 — gather driftwood and reeds before dusk. WASD to move, click to gather and fight, C to craft, B to build.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
