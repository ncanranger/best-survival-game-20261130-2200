// The game's rules and state, with no drawing and no browser in it: the Warden, the marsh's
// resource nodes, the Mire Hounds, the day/night clock, hunger and health, gathering, crafting,
// cooking and building. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react without the world knowing about screens or sound.
//
// The loop the rules make: gather by day (wood, reed, stone, shell, fish, glass) -> craft a
// better tool and cook a meal at the campfire -> build shelter, palisade and lanterns -> hold
// the night's hound wave -> dawn refills the tide pools. Hunger falls every second and twice
// as fast while sprinting; a cooked meal is worth more than the raw food it came from, so
// cooking is the trade that keeps a run alive.

import { BUILDS, DAY, FIELD, HOUND_KINDS, HOUNDS, HOTBAR, NODES, PLAYER, RECIPES, SCORE, TOOLS, WEATHER, WEATHER_KINDS } from './config.js';

export const KIND_DRIFTWOOD = 0;
export const KIND_REED = 1;
export const KIND_STONE = 2;
export const KIND_SHELL = 3;
export const KIND_TIDEPOOL = 4;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_CRAFT = 8;
export const EVENT_BUILD = 16;
export const EVENT_NIGHT = 32;
export const EVENT_DAWN = 64;
export const EVENT_WIN = 128;

const NODE_ITEM = {
  [KIND_DRIFTWOOD]: 'wood',
  [KIND_REED]: 'reed',
  [KIND_STONE]: 'stone',
  [KIND_SHELL]: 'shell',
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2 + 60, radius: PLAYER.radius,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, stamina: PLAYER.maxStamina,
    tool: 0, facing: -Math.PI / 2, attackTimer: 0, swing: 0, torchTimer: 0,
  };
  const state = {
    player,
    nodes: [],
    hounds: [],
    builds: [],
    rain: [],
    inventory: { wood: 0, reed: 0, stone: 0, shell: 0, glass: 0, fish: 0, meat: 0, meal: 0, bone: 0 },
    day: 1,
    time: 0,
    night: false,
    weather: 'clear',
    trapBaited: false,
    floaters: [],
    aim: { x: FIELD.width / 2, y: FIELD.height / 2 },
    houndsSpawned: 0,
    houndsBeaten: 0,
    crafted: 0,
    built: 0,
    gathered: 0,
    score: 0,
    won: false,
    over: false,
    elapsed: 0,
    houndTimer: 0,
    message: '',
    messageTimer: 0,
    // UI the world owns because the rules read it: open menus and the selected slot.
    craftOpen: false,
    buildOpen: false,
    buildGhost: null,
  };

  function say(text) {
    state.message = text;
    state.messageTimer = 3;
  }

  function scatterNodes() {
    state.nodes = [];
    const kinds = [
      [KIND_DRIFTWOOD, NODES.driftwood.count, NODES.driftwood.amount, NODES.driftwood.respawnSeconds],
      [KIND_REED, NODES.reed.count, NODES.reed.amount, NODES.reed.respawnSeconds],
      [KIND_STONE, NODES.stone.count, NODES.stone.amount, NODES.stone.respawnSeconds],
      [KIND_SHELL, NODES.shell.count, NODES.shell.amount, NODES.shell.respawnSeconds],
      [KIND_TIDEPOOL, NODES.tidepool.count, 0, NODES.tidepool.respawnSeconds],
    ];
    for (const [kind, count, amount, respawn] of kinds) {
      for (let i = 0; i < count; i += 1) {
        // Keep the camp clearing (centre) free of nodes so the camp reads at a glance.
        let x = 0;
        let y = 0;
        do {
          x = 60 + random() * (FIELD.width - 120);
          y = 90 + random() * (FIELD.height - 170);
        } while (distance(x, y, FIELD.width / 2, FIELD.height / 2) < 130);
        state.nodes.push({
          kind, x, y, amount, maxAmount: amount,
          fish: kind === KIND_TIDEPOOL ? NODES.tidepool.fish : 0,
          glass: kind === KIND_TIDEPOOL ? NODES.tidepool.glass : 0,
          respawn, timer: 0, bob: random() * Math.PI * 2,
        });
      }
    }
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 60;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.stamina = PLAYER.maxStamina;
    player.tool = 0;
    player.facing = -Math.PI / 2;
    player.attackTimer = 0;
    player.swing = 0;
    player.torchTimer = 0;
    state.hounds = [];
    state.builds = [];
    state.rain = [];
    state.inventory = { wood: 0, reed: 0, stone: 0, shell: 0, glass: 0, fish: 0, meat: 0, meal: 0, bone: 0 };
    state.day = 1;
    state.time = 0;
    state.night = false;
    state.weather = 'clear';
    state.trapBaited = false;
    state.floaters = [];
    state.houndsSpawned = 0;
    state.houndsBeaten = 0;
    state.crafted = 0;
    state.built = 0;
    state.gathered = 0;
    state.score = 0;
    state.won = false;
    state.over = false;
    state.elapsed = 0;
    state.houndTimer = 0;
    state.message = '';
    state.messageTimer = 0;
    state.craftOpen = false;
    state.buildOpen = false;
    state.buildGhost = null;
    scatterNodes();
    // Rain comes and goes: a few drops per second while it rains.
    for (let i = 0; i < 40; i += 1) {
      state.rain.push({ x: random() * FIELD.width, y: random() * FIELD.height, speed: 260 + random() * 120 });
    }
  }

  function isNight() {
    return state.time >= DAY.nightStart;
  }

  function isDusk() {
    return state.time >= DAY.duskStart && state.time < DAY.nightStart;
  }

  function campfire() {
    return state.builds.find((b) => b.id === 'campfire');
  }

  function nearCampfire(range) {
    const fire = campfire();
    return fire !== undefined && distance(player.x, player.y, fire.x, fire.y) < range;
  }

  function nearShelter(range) {
    return state.builds.some((b) => b.id === 'shelter' && distance(player.x, player.y, b.x, b.y) < range);
  }

  function nearLantern(x, y) {
    return state.builds.some((b) => b.id === 'lantern' && distance(x, y, b.x, b.y) < HOUNDS.lanternKeepAway);
  }

  function hasCost(cost) {
    return Object.entries(cost).every(([item, n]) => (state.inventory[item] ?? 0) >= n);
  }

  function payCost(cost) {
    for (const [item, n] of Object.entries(cost)) state.inventory[item] -= n;
  }

  function toolTier() {
    return TOOLS[player.tool];
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 0.9 });
    if (state.floaters.length > 24) state.floaters.shift();
  }

  /** Gather the nearest node in range; returns true when something was gathered. */
  function gatherNearest() {
    let best = null;
    let bestDist = PLAYER.gatherRange;
    for (const node of state.nodes) {
      if (node.amount <= 0 && node.kind !== KIND_TIDEPOOL) continue;
      if (node.kind === KIND_TIDEPOOL && node.fish <= 0 && node.glass <= 0) continue;
      const d = distance(player.x, player.y, node.x, node.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    if (best === null) return false;
    const tier = toolTier();
    if (best.kind === KIND_TIDEPOOL) {
      if (best.fish > 0) {
        best.fish -= 1;
        state.inventory.fish += 1;
        addFloater(best.x, best.y - 20, '+1 fish', '#7fd4c9');
        say('Caught a tide fish. (+1 fish)');
      } else {
        best.glass -= 1;
        state.inventory.glass += 1;
        addFloater(best.x, best.y - 20, '+1 glass', '#cfeef2');
        say('Pried out a glass shard. (+1 glass)');
      }
    } else {
      const take = Math.min(best.amount, Math.max(1, Math.round(tier.gather)));
      best.amount -= take;
      const item = NODE_ITEM[best.kind];
      state.inventory[item] += take;
      addFloater(best.x, best.y - 20, `+${take} ${item}`, '#f2c94c');
      say(`Gathered ${take} ${item}.`);
    }
    state.gathered += 1;
    state.score += SCORE.perGather;
    return true;
  }

  /** Swing the equipped tool toward (tx, ty): hits hounds, else gathers a node in range. */
  function swingAt(tx, ty) {
    if (player.attackTimer > 0) return 0;
    player.attackTimer = PLAYER.attackCooldown;
    player.swing = 0.22;
    player.facing = Math.atan2(ty - player.y, tx - player.x);
    let events = 0;
    const tier = toolTier();
    for (const hound of state.hounds) {
      if (hound.health <= 0) continue;
      const d = distance(player.x, player.y, hound.x, hound.y);
      if (d < PLAYER.attackRange + hound.radius) {
        hound.health -= tier.damage;
        hound.flash = 0.15;
        addFloater(hound.x, hound.y - 24, `-${tier.damage}`, '#ff8a65');
        // Knock the hound back a step so the hit reads instantly.
        const angle = Math.atan2(hound.y - player.y, hound.x - player.x);
        hound.x += Math.cos(angle) * 14;
        hound.y += Math.sin(angle) * 14;
        if (hound.health <= 0) {
          state.houndsBeaten += 1;
          state.score += SCORE.perHound;
          state.inventory.meat += 1;
          state.inventory.bone += 1;
          addFloater(hound.x, hound.y - 34, '+1 meat +1 bone', '#9ae6a7');
          say('Hound down! +1 meat, +1 bone.');
          events |= EVENT_PICKUP;
        }
      }
    }
    if (!(events & EVENT_PICKUP)) gatherNearest();
    return events;
  }

  /** Cook or craft recipe index `n` (1-based in the open menu). Returns true when it worked. */
  function craftRecipe(n) {
    const recipe = RECIPES[n - 1];
    if (!recipe) return false;
    if (recipe.kind === 'meal' && !campfire()) {
      say('Meals need a campfire — build one first (B).');
      return false;
    }
    if (recipe.id === 'kiln-goods' && !state.builds.some((b) => b.id === 'kiln')) {
      say('Glass needs a Stone Kiln — build one first (B).');
      return false;
    }
    if (recipe.id === 'bait' && !state.builds.some((b) => b.id === 'tidetrap')) {
      say('No Tide Trap built — build one first (B).');
      return false;
    }
    if (recipe.id === 'bait' && state.trapBaited) {
      say('Tide Trap is already baited.');
      return false;
    }
    if (!hasCost(recipe.cost)) {
      say(`Need ${Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}.`);
      return false;
    }
    payCost(recipe.cost);
    if (recipe.kind === 'tool') {
      player.tool = TOOLS.findIndex((t) => t.id === recipe.id);
      say(`${recipe.name} equipped — tier ${player.tool + 1}.`);
    } else if (recipe.kind === 'meal') {
      // A cooked meal goes in the pack: eat it later from the hotbar (slot 7) when it matters.
      state.inventory.meal += 1;
      if (recipe.id === 'meal-shell') say('Cooked Shellfish packed. +1 meal.');
      else if (recipe.id === 'meal-fish') say('Smoked Fish packed. +1 meal.');
      else say('Hound Stew packed. +1 meal.');
    } else if (recipe.id === 'basket') {
      say('Reed Basket woven. +4 inventory slots (carry more).');
    } else if (recipe.id === 'bandage') {
      player.health = clamp(player.health + 25, 0, PLAYER.maxHealth);
      say('Bandage applied. +25 health.');
    } else if (recipe.id === 'kiln-goods') {
      state.inventory.glass += 1;
      say('Kiln baked a glass shard. +1 glass.');
    } else if (recipe.id === 'trap') {
      placeBuild('spikes', player.x + Math.cos(player.facing) * 50, player.y + Math.sin(player.facing) * 50, true);
    } else if (recipe.id === 'torch') {
      player.torchTimer = 20;
      say('Torch lit — bright light for 20 s.');
    } else if (recipe.id === 'bait') {
      state.trapBaited = true;
      say('Trap baited: -1 fish now, +4 fish at dawn. The trade is made.');
    }
    state.crafted += 1;
    state.score += SCORE.perCraft;
    return true;
  }

  /** Place a build at (x, y); `free` skips the cost (crafted traps place themselves). */
  function placeBuild(id, x, y, free = false) {
    const def = BUILDS.find((b) => b.id === id);
    if (!def) return false;
    if (!free) {
      if (!hasCost(def.cost)) {
        say(`Need ${Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(' + ')} for ${def.name}.`);
        return false;
      }
      payCost(def.cost);
    }
    const build = { id, x: clamp(x, 50, FIELD.width - 50), y: clamp(y, 110, FIELD.height - 60), hp: id === 'palisade' ? 120 : 0, timer: 0 };
    state.builds.push(build);
    state.built += 1;
    state.score += SCORE.perBuild;
    if (!free) say(`${def.name} built.`);
    return true;
  }

  function spawnHound() {
    const night = state.day;
    // The wave is not just more hounds, it is different hounds: Runner, Breaker, Lurker in turn.
    const kindIds = ['runner', 'breaker', 'lurker'];
    const kindId = kindIds[state.houndsSpawned % kindIds.length];
    const kind = HOUND_KINDS[kindId];
    const weatherMod = WEATHER[state.weather];
    const edge = random() < 0.5 ? 0 : 1;
    const x = edge === 0 ? 30 + random() * 120 : FIELD.width - 150 + random() * 120;
    const y = 100 + random() * (FIELD.height - 200);
    const health = Math.round((HOUNDS.baseHealth + HOUNDS.healthPerNight * (night - 1)) * kind.health);
    state.hounds.push({
      x, y, radius: kind.radius, kind: kindId, color: kind.color,
      health, maxHealth: health,
      speed: (HOUNDS.baseSpeed + HOUNDS.speedPerNight * (night - 1)) * kind.speed * weatherMod.houndSpeed,
      attackTimer: 0, windup: 0, flash: 0, leg: random() * Math.PI * 2,
    });
    state.houndsSpawned += 1;
  }

  function stepHounds(dt) {
    for (const hound of state.hounds) {
      if (hound.health <= 0) continue;
      if (hound.flash > 0) hound.flash -= dt;
      if (hound.attackTimer > 0) hound.attackTimer -= dt;
      hound.leg += dt * 10;
      // A Breaker hunts the palisade first; a Lurker gives lit lanterns a wide berth.
      let target = player;
      let blocked = false;
      for (const build of state.builds) {
        if (build.id !== 'palisade' || build.hp <= 0) continue;
        if (hound.kind === 'breaker' && distance(hound.x, hound.y, build.x, build.y) < 220) {
          target = build;
          blocked = true;
          break;
        }
        if (distance(hound.x, hound.y, build.x, build.y) < 70) {
          target = build;
          blocked = true;
          break;
        }
      }
      const dx = target.x - hound.x;
      const dy = target.y - hound.y;
      const d = Math.hypot(dx, dy) || 1;
      const lanternRange = hound.kind === 'lurker' ? HOUNDS.lanternKeepAway * 1.5 : HOUNDS.lanternKeepAway;
      // Lantern light keeps hounds at arm's length.
      if (!blocked && nearLantern(hound.x, hound.y) && d < lanternRange + 40) {
        hound.x -= (dx / d) * hound.speed * dt;
        hound.y -= (dy / d) * hound.speed * dt;
      } else if (blocked && d < 46) {
        // Telegraph: the hound rears up for half a second before it bites the palisade.
        if (hound.attackTimer <= 0 && hound.windup <= 0) hound.windup = 0.5;
        if (hound.windup > 0) {
          hound.windup -= dt;
          if (hound.windup <= 0) {
            target.hp -= HOUNDS.damage;
            hound.attackTimer = HOUNDS.attackCooldown;
            if (target.hp <= 0) say('A palisade broke!');
          }
        }
      } else if (!blocked && d < hound.radius + player.radius + 6) {
        // Telegraph: the hound rears up for half a second before it bites the Warden.
        if (hound.attackTimer <= 0 && hound.windup <= 0) hound.windup = 0.5;
        if (hound.windup > 0) {
          hound.windup -= dt;
          if (hound.windup <= 0) {
            player.health -= HOUNDS.damage;
            addFloater(player.x, player.y - 28, `-${HOUNDS.damage}`, '#ff5a4a');
            hound.attackTimer = HOUNDS.attackCooldown;
            player.facing = Math.atan2(hound.y - player.y, hound.x - player.x);
            if (player.health <= 0) {
              player.health = 0;
              state.over = true;
            }
          }
        }
      } else {
        hound.windup = 0;
        hound.x += (dx / d) * hound.speed * dt;
        hound.y += (dy / d) * hound.speed * dt;
      }
      hound.x = clamp(hound.x, 16, FIELD.width - 16);
      hound.y = clamp(hound.y, 96, FIELD.height - 16);
      // Spike traps bite.
      for (const build of state.builds) {
        if (build.id !== 'spikes') continue;
        if (distance(hound.x, hound.y, build.x, build.y) < 26) {
          hound.health -= 25;
          addFloater(hound.x, hound.y - 24, '-25', '#ff8a65');
          build.hp = -1;
          if (hound.health <= 0) {
            state.houndsBeaten += 1;
            state.score += SCORE.perHound;
            state.inventory.meat += 1;
            state.inventory.bone += 1;
            say('A spike trap took a hound! +1 meat, +1 bone.');
          }
        }
      }
    }
    state.hounds = state.hounds.filter((h) => h.health > 0);
    state.builds = state.builds.filter((b) => b.hp >= 0 || b.id !== 'palisade');
    state.builds = state.builds.filter((b) => !(b.id === 'spikes' && b.hp === -1));
  }

  function stepNodes(dt) {
    for (const node of state.nodes) {
      node.bob += dt * 2;
      if (node.kind === KIND_TIDEPOOL) {
        if (node.fish < NODES.tidepool.fish || node.glass < NODES.tidepool.glass) {
          node.timer += dt;
          if (node.timer >= node.respawn) {
            node.timer = 0;
            if (node.fish < NODES.tidepool.fish) node.fish += 1;
            else if (node.glass < NODES.tidepool.glass) node.glass += 1;
          }
        }
      } else if (node.amount < node.maxAmount) {
        node.timer += dt;
        if (node.timer >= node.respawn) {
          node.timer = 0;
          node.amount += 1;
        }
      }
    }
  }

  /**
   * One fixed step. `move` is {x, y} steering, `sprint` the sprint key, `aim` the mouse in
   * field space, `actions` the ACTION_* flags taken this frame. Returns EVENT_* flags.
   */
  function step(dt, move, sprint, aim, actions) {
    let events = 0;
    if (state.over || state.won) return events;
    state.elapsed += dt;
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (player.attackTimer > 0) player.attackTimer -= dt;
    if (player.swing > 0) player.swing -= dt;
    if (player.torchTimer > 0) player.torchTimer -= dt;

    // The clock: dawn starts a new day, dusk warns, night spawns the wave.
    if (state.time >= DAY.seconds) {
      state.time = 0;
      state.day += 1;
      state.houndsSpawned = 0;
      state.night = false;
      state.weather = WEATHER_KINDS[(state.day - 1) % WEATHER_KINDS.length];
      // The Tide Trap only pays when it was baited: fish spent at dusk for fish at dawn.
      if (state.trapBaited && state.builds.some((b) => b.id === 'tidetrap')) {
        state.inventory.fish += 4;
        state.trapBaited = false;
        say('Dawn: the baited Tide Trap hauled in 4 fish.');
      } else if (state.builds.some((b) => b.id === 'tidetrap')) {
        say('Dawn: the Tide Trap stood empty — bait it (C) to catch fish.');
      }
      if (state.day > DAY.totalNights) {
        state.won = true;
        // The win bonus counts the nights survived (7), not the day the run ends on (8):
        // the win panel's counters and the score must tell the same story.
        state.score += DAY.totalNights * SCORE.perNight;
        return events | EVENT_WIN;
      }
      events |= EVENT_DAWN;
      say(`Day ${state.day} — gather before dusk.`);
    }
    const nightNow = isNight();
    if (nightNow && !state.night) {
      state.night = true;
      state.houndTimer = 0;
      events |= EVENT_NIGHT;
      say(`Night ${state.day}: ${HOUNDS.countForNight(state.day)} Mire Hounds are coming!`);
    }

    // Movement: sprint costs stamina, standing still in the marsh restores it.
    // Squall weather halves the recovery: a storm night is a tired night.
    const weatherMod = WEATHER[state.weather];
    const sprinting = sprint && player.stamina > 1 && (move.x !== 0 || move.y !== 0);
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const len = Math.hypot(move.x, move.y) || 1;
    player.x = clamp(player.x + (move.x / len) * speed * dt, player.radius, FIELD.width - player.radius);
    player.y = clamp(player.y + (move.y / len) * speed * dt, 96 + player.radius, FIELD.height - player.radius);
    if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.sprintStaminaPerSecond * dt);
    else player.stamina = Math.min(PLAYER.maxStamina, player.stamina + PLAYER.staminaRegenPerSecond * weatherMod.staminaRegen * dt);
    if (move.x !== 0 || move.y !== 0) player.facing = Math.atan2(move.y, move.x);
    state.aim = aim;
    for (const floater of state.floaters) {
      floater.life -= dt;
      floater.y -= 22 * dt;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);

    // Hunger ticks always; sprinting doubles it. Starving drains health; fed, health regrows.
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerPerSecond * (sprinting ? 2 : 1) * dt);
    if (player.hunger <= 0) {
      player.health -= PLAYER.healthDrainHungryPerSecond * dt;
    } else if (player.hunger > 70 && player.health < PLAYER.maxHealth) {
      player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.healthRegenPerSecond * dt);
    }
    // Cold nights bite unless the Warden is warm: by a campfire, under a lantern, or sheltered.
    if (state.night && !nearCampfire(150) && !nearLantern(player.x, player.y)) {
      const cold = PLAYER.nightColdPerSecond * (nearShelter(170) ? 0.5 : 1);
      player.health -= cold * dt;
    }
    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      return events | EVENT_OVER;
    }

    // Hound wave: spawn across the first seconds of the night, then hunt.
    if (state.night && state.houndsSpawned < HOUNDS.countForNight(state.day)) {
      state.houndTimer -= dt;
      if (state.houndTimer <= 0) {
        spawnHound();
        state.houndTimer = 1.6;
      }
    }
    stepHounds(dt);
    stepNodes(dt);

    // Rain drifts across the marsh; it is only weather, never a rule.
    for (const drop of state.rain) {
      drop.y += drop.speed * dt;
      drop.x -= drop.speed * 0.25 * dt;
      if (drop.y > FIELD.height) {
        drop.y = 80;
        drop.x = random() * FIELD.width;
      }
    }

    // One-shot actions, taken once.
    if (actions & 16) events |= swingAt(aim.x, aim.y);
    if (actions & 1) {
      // Interact repairs a damaged palisade first (2 wood, +50 HP), else gathers.
      const damaged = state.builds.find((b) => b.id === 'palisade' && b.hp > 0 && b.hp < 120 && distance(player.x, player.y, b.x, b.y) < 90);
      if (damaged && state.inventory.wood >= 2) {
        state.inventory.wood -= 2;
        damaged.hp = Math.min(120, damaged.hp + 50);
        addFloater(damaged.x, damaged.y - 30, '+50 palisade', '#9ae6a7');
        say('Palisade repaired. +50 HP.');
        events |= EVENT_PICKUP;
      } else if (!gatherNearest()) say('Nothing to gather here — walk to a node.');
      else events |= EVENT_PICKUP;
    }
    if (actions & 2) {
      state.craftOpen = !state.craftOpen;
      state.buildOpen = false;
    }
    if (actions & 4) {
      state.buildOpen = !state.buildOpen;
      state.craftOpen = false;
    }
    return events;
  }

  /** Eat a cooked meal from the hotbar (slot 7): +40 hunger, +10 health. */
  function eatMeal() {
    if (state.inventory.meal <= 0) {
      // A meal is cooked, not found: cook one at the campfire with C.
      say('No cooked meal — cook at the campfire (C).');
      return false;
    }
    state.inventory.meal -= 1;
    player.hunger = clamp(player.hunger + 35, 0, PLAYER.maxHunger);
    player.health = clamp(player.health + 10, 0, PLAYER.maxHealth);
    say('Ate a cooked meal. +35 hunger, +10 health.');
    return true;
  }

  function hotbarCounts() {
    return HOTBAR.map((slot) => state.inventory[slot.id] ?? 0);
  }

  reset();
  return {
    state, reset, step, swingAt, gatherNearest, craftRecipe, placeBuild, eatMeal,
    campfire, isNight, isDusk, nearCampfire, nearShelter, hotbarCounts, say,
  };
}
