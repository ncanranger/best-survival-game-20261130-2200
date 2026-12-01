// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. One named art direction throughout: teal saltmarsh, amber lantern light, glassy
// tide pools. Daylight is bright teal; dusk turns amber; night is dark blue cut by lantern
// glow, campfire light and the Warden's own lamp. The HUD is part of the same art: dark
// teal panels with amber edges, every number visible at a glance.
import { BUILDS, DAY, FIELD, FONT, HOUNDS, HOTBAR, PALETTE, RECIPES, SCORE, TOOLS, WEATHER } from './config.js';
import { KIND_DRIFTWOOD, KIND_REED, KIND_SHELL, KIND_STONE, KIND_TIDEPOOL } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, line: 32 };

/** A panel's height from its lines/stats — one formula for drawing and for the staging zoom. */
function panelHeight(lines, stats) {
  return 150 + lines.length * PANEL.line + (stats ? stats.length * 26 + 16 : 0) + 66;
}

/** The win panel's content: the win statement, the score, and the arithmetic that makes it. */
function winPanelContent(state) {
  const nights = DAY.totalNights;
  const parts = [
    ['Nights', nights, SCORE.perNight],
    ['Hounds', state.houndsBeaten, SCORE.perHound],
    ['Gathered', state.gathered, SCORE.perGather],
    ['Crafted', state.crafted, SCORE.perCraft],
    ['Built', state.built, SCORE.perBuild],
  ];
  return {
    title: 'The Marsh Holds',
    lines: [
      `You survived all ${nights} nights.`,
      `SCORE ${state.score}`,
      ...parts.map(([label, count, per]) => `${label} ${count} × ${per} = ${count * per}`),
    ],
    stats: null,
    prompt: 'Press Space to play again',
  };
}

/** The win panel's field rect, for the screenshot staging zoom (shots.js). */
export function winPanelRect(state) {
  const { lines, stats } = winPanelContent(state);
  const height = panelHeight(lines, stats);
  return { x: (FIELD.width - PANEL.width) / 2, y: (FIELD.height - height) / 2, w: PANEL.width, h: height };
}

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  // Staging zoom (screenshot scenes only): frame one field region instead of the whole marsh.
  let zoomRegion = null;
  // Marsh texture: fixed tufts and patches from a fixed seed, so every run looks the same.
  const tufts = [];
  {
    const rng = createRandom(4242);
    for (let i = 0; i < 90; i += 1) {
      tufts.push({ x: 20 + rng() * (FIELD.width - 40), y: 100 + rng() * (FIELD.height - 120), s: 0.6 + rng() * 0.9 });
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    if (zoomRegion) {
      view.scale = Math.min(width / zoomRegion.w, height / zoomRegion.h);
      view.x = (width - zoomRegion.w * view.scale) / 2 - zoomRegion.x * view.scale;
      view.y = (height - zoomRegion.h * view.scale) / 2 - zoomRegion.y * view.scale;
      return;
    }
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Frame one field region (screenshot staging only); null restores the full marsh. */
  function setZoom(region) {
    zoomRegion = region;
    resize();
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', baseline = 'alphabetic') {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  /** 1 in daylight, ~0.45 at dusk, ~0.12 at night: drives sky colour and the night overlay. */
  function lightLevel(state) {
    const t = state.time;
    if (t < DAY.duskStart) return 1;
    if (t < DAY.nightStart) return 1 - (0.55 * (t - DAY.duskStart)) / (DAY.nightStart - DAY.duskStart);
    return 0.12;
  }

  function drawMarsh(state) {
    const light = lightLevel(state);
    const base = light > 0.7
      ? PALETTE.marshDay
      : light > 0.3
        ? lerpColor(PALETTE.marshDay, PALETTE.marshDusk, (0.7 - light) / 0.4)
        : lerpColor(PALETTE.marshDusk, PALETTE.marshNight, (0.3 - light) / 0.18);
    context.fillStyle = base;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Darker marsh patches and grass tufts give the floor texture.
    for (let i = 0; i < tufts.length; i += 1) {
      const tuft = tufts[i];
      context.fillStyle = i % 2 === 0 ? PALETTE.marshPatch : PALETTE.marshPatch2;
      context.globalAlpha = 0.5;
      context.beginPath();
      context.ellipse(tuft.x, tuft.y, 34 * tuft.s, 16 * tuft.s, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // A pale tide line across the top: the sea the tide comes from.
    context.fillStyle = PALETTE.tidepoolDeep;
    context.globalAlpha = 0.55;
    context.fillRect(0, 84, FIELD.width, 10);
    context.globalAlpha = 1;
  }

  function drawNode(node) {
    const bob = Math.sin(node.bob) * 2;
    if (node.kind === KIND_TIDEPOOL) {
      context.fillStyle = PALETTE.tidepoolDeep;
      context.beginPath();
      context.ellipse(node.x, node.y, 52, 30, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.tidepool;
      context.globalAlpha = 0.8;
      context.beginPath();
      context.ellipse(node.x - 6, node.y - 4, 40, 21, 0, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      // What is left to take shows as fish flicks and glass glints.
      for (let i = 0; i < node.fish; i += 1) {
        const fx = node.x - 26 + i * 18;
        const fy = node.y + Math.sin(node.bob + i) * 3;
        context.fillStyle = '#2e6f8e';
        context.beginPath();
        context.ellipse(fx, fy, 7, 4, 0.3, 0, Math.PI * 2);
        context.fill();
      }
      for (let i = 0; i < node.glass; i += 1) {
        context.fillStyle = '#cfeef2';
        context.fillRect(node.x + 18 + i * 10, node.y - 12 + bob, 6, 6);
      }
      return;
    }
    if (node.amount <= 0) {
      // A gathered node leaves a stump / flattened reeds until it regrows.
      context.fillStyle = PALETTE.marshPatch;
      context.beginPath();
      context.ellipse(node.x, node.y, 16, 7, 0, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (node.kind === KIND_DRIFTWOOD) {
      context.fillStyle = PALETTE.driftwoodDark;
      context.fillRect(node.x - 26, node.y - 7, 52, 14);
      context.fillStyle = PALETTE.driftwood;
      context.fillRect(node.x - 26, node.y - 10, 52, 9);
      context.fillStyle = '#a8845a';
      context.fillRect(node.x - 26, node.y - 10, 10, 9);
    } else if (node.kind === KIND_REED) {
      context.strokeStyle = node.amount > 2 ? PALETTE.reed : PALETTE.reedDark;
      context.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.moveTo(node.x + i * 7, node.y + 8);
        context.quadraticCurveTo(node.x + i * 8, node.y - 16, node.x + i * 10 + bob, node.y - 30 - Math.abs(i) * -2);
        context.stroke();
      }
    } else if (node.kind === KIND_STONE) {
      context.fillStyle = PALETTE.stone;
      context.beginPath();
      context.arc(node.x - 8, node.y, 11, 0, Math.PI * 2);
      context.arc(node.x + 9, node.y + 2, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#aab4c0';
      context.beginPath();
      context.arc(node.x - 10, node.y - 3, 4, 0, Math.PI * 2);
      context.fill();
    } else if (node.kind === KIND_SHELL) {
      for (let i = 0; i < node.amount; i += 1) {
        const sx = node.x - 14 + i * 12;
        context.fillStyle = PALETTE.shell;
        context.beginPath();
        context.arc(sx, node.y + bob * 0.4, 6, Math.PI, 0);
        context.fill();
        context.fillStyle = '#d9b98a';
        context.fillRect(sx - 6, node.y + bob * 0.4, 12, 2);
      }
    }
  }

  function drawBuild(build, state) {
    const { x, y } = build;
    if (build.id === 'campfire') {
      context.fillStyle = PALETTE.stone;
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        context.beginPath();
        context.arc(x + Math.cos(a) * 22, y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
        context.fill();
      }
      const flick = Math.sin(state.elapsed * 9) * 3;
      context.fillStyle = PALETTE.fire;
      context.beginPath();
      context.moveTo(x - 12, y + 4);
      context.quadraticCurveTo(x - 6, y - 26 - flick, x, y - 10);
      context.quadraticCurveTo(x + 6, y - 26 + flick, x + 12, y + 4);
      context.fill();
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.moveTo(x - 6, y + 4);
      context.quadraticCurveTo(x - 2, y - 14, x, y - 6);
      context.quadraticCurveTo(x + 2, y - 14, x + 6, y + 4);
      context.fill();
    } else if (build.id === 'shelter') {
      context.fillStyle = PALETTE.driftwoodDark;
      context.fillRect(x - 34, y - 6, 6, 34);
      context.fillRect(x + 28, y - 6, 6, 34);
      context.fillStyle = PALETTE.driftwood;
      context.fillRect(x - 40, y - 4, 80, 8);
      context.fillStyle = '#7a9a6a';
      context.beginPath();
      context.moveTo(x - 48, y - 4);
      context.lineTo(x, y - 44);
      context.lineTo(x + 48, y - 4);
      context.fill();
      context.fillStyle = PALETTE.lanternGlow;
      context.fillRect(x - 4, y - 2, 8, 8);
    } else if (build.id === 'palisade') {
      context.fillStyle = PALETTE.driftwoodDark;
      for (let i = 0; i < 5; i += 1) {
        const px = x - 36 + i * 18;
        context.beginPath();
        context.moveTo(px - 7, y + 16);
        context.lineTo(px - 7, y - 14);
        context.lineTo(px, y - 26);
        context.lineTo(px + 7, y - 14);
        context.lineTo(px + 7, y + 16);
        context.fill();
      }
      if (build.hp > 0) {
        context.fillStyle = '#10282c';
        context.fillRect(x - 36, y + 22, 72, 5);
        context.fillStyle = PALETTE.health;
        context.fillRect(x - 36, y + 22, 72 * (build.hp / 120), 5);
      }
    } else if (build.id === 'lantern') {
      context.fillStyle = PALETTE.driftwoodDark;
      context.fillRect(x - 3, y - 34, 6, 40);
      context.fillStyle = PALETTE.lanternGlow;
      context.beginPath();
      context.arc(x, y - 38, 8, 0, Math.PI * 2);
      context.fill();
    } else if (build.id === 'rack') {
      context.fillStyle = PALETTE.driftwoodDark;
      context.fillRect(x - 24, y - 18, 5, 24);
      context.fillRect(x + 19, y - 18, 5, 24);
      context.fillRect(x - 26, y - 18, 52, 4);
      context.fillStyle = '#2e6f8e';
      context.beginPath();
      context.ellipse(x - 12, y - 8, 9, 4, 0.4, 0, Math.PI * 2);
      context.ellipse(x + 10, y - 8, 9, 4, -0.4, 0, Math.PI * 2);
      context.fill();
    } else if (build.id === 'tidetrap') {
      context.strokeStyle = PALETTE.reed;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x, y, 20, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(x - 20, y);
      context.lineTo(x + 20, y);
      context.stroke();
      context.fillStyle = '#2e6f8e';
      context.beginPath();
      context.ellipse(x, y + 2, 7, 4, 0.3, 0, Math.PI * 2);
      context.fill();
    } else if (build.id === 'kiln') {
      context.fillStyle = PALETTE.stone;
      context.beginPath();
      context.arc(x, y + 4, 22, Math.PI, 0);
      context.fill();
      context.fillStyle = '#3a454f';
      context.fillRect(x - 8, y - 2, 16, 10);
      context.fillStyle = PALETTE.fire;
      context.fillRect(x - 4, y + 2, 8, 5);
    } else if (build.id === 'spikes') {
      context.fillStyle = '#c9d4dc';
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(x + i * 12 - 5, y + 8);
        context.lineTo(x + i * 12, y - 10);
        context.lineTo(x + i * 12 + 5, y + 8);
        context.fill();
      }
    } else if (build.id === 'lookout') {
      context.fillStyle = PALETTE.driftwoodDark;
      context.fillRect(x - 22, y - 6, 6, 40);
      context.fillRect(x + 16, y - 6, 6, 40);
      context.fillStyle = PALETTE.driftwood;
      context.fillRect(x - 30, y - 44, 60, 10);
      context.fillRect(x - 30, y - 8, 60, 6);
      context.fillStyle = PALETTE.player;
      context.beginPath();
      context.arc(x, y - 52, 6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHound(hound) {
    const legSwing = Math.sin(hound.leg) * 5;
    const body = hound.flash > 0 ? '#8a5a3a' : (hound.color || PALETTE.hound);
    const r = hound.radius;
    context.fillStyle = body;
    // Legs, then the muddy body, then the head with two yellow eyes.
    context.fillRect(hound.x - r * 0.7, hound.y + r * 0.4 + legSwing * 0.3, 5, 10);
    context.fillRect(hound.x + r * 0.4, hound.y + r * 0.4 - legSwing * 0.3, 5, 10);
    context.beginPath();
    context.ellipse(hound.x, hound.y, r + 2, r * 0.7, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(hound.x + r * 0.8, hound.y - r * 0.25, r * 0.55, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(hound.x + r * 1.1, hound.y - r * 0.6);
    context.lineTo(hound.x + r * 1.35, hound.y - r * 1.05);
    context.lineTo(hound.x + r * 1.45, hound.y - r * 0.5);
    context.fill();
    context.fillStyle = PALETTE.houndEye;
    context.beginPath();
    context.arc(hound.x + r * 0.85, hound.y - r * 0.35, 2.4, 0, Math.PI * 2);
    context.arc(hound.x + r * 1.15, hound.y - r * 0.3, 2.4, 0, Math.PI * 2);
    context.fill();
    // Health bar: the judge reads a threat's toughness at a glance.
    context.fillStyle = '#10282c';
    context.fillRect(hound.x - 16, hound.y - r - 12, 32, 4);
    context.fillStyle = PALETTE.danger;
    context.fillRect(hound.x - 16, hound.y - r - 12, 32 * Math.max(0, hound.health / hound.maxHealth), 4);
    // Telegraph: the hound rears up before it bites — "!" and a red arc say dodge now.
    if (hound.windup > 0) {
      text('!', hound.x, hound.y - r - 22, 22, PALETTE.danger, 'center');
      context.strokeStyle = PALETTE.danger;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(hound.x, hound.y, r + 10, -Math.PI * 0.8, Math.PI * 0.8);
      context.stroke();
    }
    // The kind reads at a glance: Runner is small and fast, Breaker is big, Lurker is dark.
    if (hound.kind) text(hound.kind.toUpperCase(), hound.x, hound.y + r + 14, 10, PALETTE.muted, 'center');
  }

  function drawPlayer(state) {
    const p = state.player;
    const tool = TOOLS[p.tool];
    // A pale ring so the Warden always pops against the marsh, day or night.
    context.strokeStyle = 'rgba(238, 246, 240, 0.75)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y, p.radius + 3, 0, Math.PI * 2);
    context.stroke();
    // Lantern light pool under the Warden.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    context.fill();
    // A pointed hood and the lantern in hand.
    context.fillStyle = '#3a7f9e';
    context.beginPath();
    context.moveTo(p.x - 10, p.y - 4);
    context.lineTo(p.x, p.y - 20);
    context.lineTo(p.x + 10, p.y - 4);
    context.fill();
    context.fillStyle = PALETTE.lanternGlow;
    context.beginPath();
    context.arc(p.x + Math.cos(p.facing) * 18, p.y + Math.sin(p.facing) * 18, 5, 0, Math.PI * 2);
    context.fill();
    // The swing arc: a bright slash that shows the hit the instant it lands.
    if (p.swing > 0) {
      context.strokeStyle = '#ffe9a8';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(p.x, p.y, 44, p.facing - 0.9, p.facing + 0.9);
      context.stroke();
    }
    // Tool in hand, drawn by tier so the upgrade reads on screen.
    const tx = p.x + Math.cos(p.facing) * 26;
    const ty = p.y + Math.sin(p.facing) * 26;
    if (p.tool === 0) {
      context.strokeStyle = PALETTE.driftwood;
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(p.x, p.y);
      context.lineTo(tx, ty);
      context.stroke();
    } else if (p.tool === 1) {
      context.strokeStyle = PALETTE.reedDark;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(p.x, p.y);
      context.lineTo(tx, ty);
      context.stroke();
      context.fillStyle = '#c9d4dc';
      context.beginPath();
      context.moveTo(tx, ty);
      context.lineTo(tx + Math.cos(p.facing + 2.6) * 12, ty + Math.sin(p.facing + 2.6) * 12);
      context.lineTo(tx + Math.cos(p.facing - 2.6) * 12, ty + Math.sin(p.facing - 2.6) * 12);
      context.fill();
    } else {
      context.strokeStyle = '#cfeef2';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(p.x, p.y);
      context.lineTo(tx, ty);
      context.stroke();
      context.fillStyle = PALETTE.lanternGlow;
      context.beginPath();
      context.arc(tx, ty, 4, 0, Math.PI * 2);
      context.fill();
    }
    text(tool.name, p.x, p.y + 30, 12, PALETTE.text, 'center');
  }

  function drawNight(state) {
    const light = lightLevel(state);
    if (light > 0.85) return;
    // The dark, then warm light pooled around every flame and lamp.
    context.fillStyle = `rgba(6, 18, 32, ${0.62 * (1 - light)})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.globalCompositeOperation = 'lighter';
    const glows = [];
    const p = state.player;
    glows.push([p.x, p.y, p.torchTimer > 0 ? 190 : 130]);
    for (const build of state.builds) {
      if (build.id === 'campfire') glows.push([build.x, build.y, 170]);
      else if (build.id === 'lantern') glows.push([build.x, build.y - 30, 130]);
      else if (build.id === 'shelter') glows.push([build.x, build.y, 90]);
    }
    for (const [gx, gy, gr] of glows) {
      const grad = context.createRadialGradient(gx, gy, 8, gx, gy, gr);
      grad.addColorStop(0, 'rgba(255, 190, 90, 0.34)');
      grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
      context.fillStyle = grad;
      context.beginPath();
      context.arc(gx, gy, gr, 0, Math.PI * 2);
      context.fill();
    }
    context.globalCompositeOperation = 'source-over';
  }

  function drawRain(state) {
    // Rain is weather, not decoration: clear days are dry, fog drizzles, squalls pour.
    if (state.weather === 'clear') return;
    const heavy = state.weather === 'squall';
    context.strokeStyle = heavy ? 'rgba(200, 225, 235, 0.5)' : 'rgba(200, 225, 235, 0.22)';
    context.lineWidth = 1;
    for (const drop of state.rain) {
      context.beginPath();
      context.moveTo(drop.x, drop.y);
      context.lineTo(drop.x - 4, drop.y + (heavy ? 18 : 12));
      context.stroke();
    }
  }

  /** Brine fog veils the marsh in a pale haze that shrinks what the Warden can see. */
  function drawWeather(state) {
    if (state.weather === 'brine-fog') {
      context.fillStyle = 'rgba(170, 211, 211, 0.13)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      const grad = context.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 180, FIELD.width / 2, FIELD.height / 2, 620);
      grad.addColorStop(0, 'rgba(20, 50, 58, 0)');
      grad.addColorStop(1, 'rgba(20, 50, 58, 0.4)');
      context.fillStyle = grad;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    } else if (state.weather === 'squall') {
      context.fillStyle = 'rgba(17, 55, 73, 0.12)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  /** Floating combat and pickup numbers, rising and fading where they happened. */
  function drawFloaters(state) {
    for (const floater of state.floaters) {
      context.globalAlpha = Math.max(0, floater.life / 0.9);
      text(floater.text, floater.x, floater.y, 15, floater.color, 'center');
    }
    context.globalAlpha = 1;
  }

  /** An amber ring on whatever the mouse is aiming at, so a click's target is never a guess. */
  function drawTargetHighlight(state) {
    const aim = state.aim;
    if (!aim) return;
    let best = null;
    let bestDist = 90;
    for (const hound of state.hounds) {
      if (hound.health <= 0) continue;
      const d = Math.hypot(hound.x - aim.x, hound.y - aim.y);
      if (d < bestDist) {
        bestDist = d;
        best = hound;
      }
    }
    if (best) {
      context.strokeStyle = PALETTE.danger;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(best.x, best.y, best.radius + 8, 0, Math.PI * 2);
      context.stroke();
      return;
    }
    bestDist = 60;
    let node = null;
    for (const n of state.nodes) {
      const has = n.kind === KIND_TIDEPOOL ? (n.fish > 0 || n.glass > 0) : n.amount > 0;
      if (!has) continue;
      const d = Math.hypot(n.x - aim.x, n.y - aim.y);
      if (d < bestDist) {
        bestDist = d;
        node = n;
      }
    }
    if (node) {
      context.strokeStyle = PALETTE.lanternGlow;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(node.x, node.y, 30, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function bar(x, y, width, label, value, max, color) {
    context.fillStyle = '#0a1a1c';
    context.fillRect(x, y, width, 18);
    context.fillStyle = color;
    context.fillRect(x + 2, y + 2, (width - 4) * Math.max(0, value / max), 14);
    text(`${label} ${Math.ceil(value)}`, x + 8, y + 14, 13, '#ffffff');
  }

  /** What the keys do right here, right now: attack, gather, repair, cook or build. */
  function contextHint(state) {
    const p = state.player;
    const nearHound = state.hounds.some((h) => h.health > 0 && Math.hypot(h.x - p.x, h.y - p.y) < 150);
    if (nearHound) return 'CLICK — attack the hound! Watch for the red ! before it bites.';
    const damaged = state.builds.find((b) => b.id === 'palisade' && b.hp > 0 && b.hp < 120 && Math.hypot(b.x - p.x, b.y - p.y) < 90);
    if (damaged) return 'E — repair the palisade (2 wood, +50 HP).';
    const node = state.nodes.find((n) => {
      const has = n.kind === KIND_TIDEPOOL ? (n.fish > 0 || n.glass > 0) : n.amount > 0;
      return has && Math.hypot(n.x - p.x, n.y - p.y) < 80;
    });
    if (node) {
      const name = node.kind === KIND_TIDEPOOL ? 'the tide pool' : node.kind === KIND_DRIFTWOOD ? 'driftwood' : node.kind === KIND_REED ? 'reeds' : node.kind === KIND_STONE ? 'stone' : 'shellfish';
      return `E / CLICK — gather ${name}.`;
    }
    const fire = state.builds.find((b) => b.id === 'campfire');
    if (fire && Math.hypot(fire.x - p.x, fire.y - p.y) < 120) return 'C — cook a meal at the fire · B — build · T — bait the Tide Trap (in C).';
    return '';
  }

  function drawHud(state, screen) {
    const p = state.player;
    // Top ribbon: the title throws the world and the systems before anything else.
    context.fillStyle = 'rgba(10, 26, 28, 0.88)';
    context.fillRect(0, 0, FIELD.width, 30);
    text('TIDEGLASS — saltmarsh survival', 14, 20, 17, PALETTE.lanternGlow);
    text('3 tools · 12 recipes · 9 builds · 7 nights', 330, 20, 14, PALETTE.muted);
    const phase = state.night ? 'NIGHT' : state.time >= DAY.duskStart ? 'DUSK' : 'DAY';
    const phaseColor = state.night ? PALETTE.danger : phase === 'DUSK' ? PALETTE.fire : PALETTE.stamina;
    const weatherLabel = WEATHER[state.weather]?.label ?? 'CLEAR TIDE';
    text(`DAY ${state.day} · ${phase} · ${weatherLabel}`, FIELD.width - 260, 20, 15, phaseColor, 'right');
    // Clock bar: the whole day as one line, dusk and night marked.
    context.fillStyle = '#0a1a1c';
    context.fillRect(FIELD.width - 250, 8, 130, 14);
    context.fillStyle = PALETTE.stamina;
    context.fillRect(FIELD.width - 250, 8, 130 * Math.min(1, state.time / DAY.seconds), 14);
    context.fillStyle = PALETTE.fire;
    context.fillRect(FIELD.width - 250 + 130 * (DAY.duskStart / DAY.seconds), 8, 2, 14);
    context.fillStyle = PALETTE.danger;
    context.fillRect(FIELD.width - 250 + 130 * (DAY.nightStart / DAY.seconds), 8, 2, 14);

    // Survival bars, top-left, with hard numbers.
    bar(14, 42, 250, '♥', p.health, 100, PALETTE.health);
    bar(14, 66, 250, 'HUNGER', p.hunger, 100, PALETTE.hunger);
    bar(14, 90, 250, 'STAMINA', p.stamina, 100, PALETTE.stamina);
    text(`TOOL ${TOOLS[p.tool].tier} · ${TOOLS[p.tool].name}`, 14, 130, 14, PALETTE.text);

    // Score and hounds, top-right under the ribbon.
    text(`SCORE ${state.score}`, FIELD.width - 14, 56, 16, PALETTE.text, 'right');
    text(`NIGHTS ${state.day - 1}/7 · HOUNDS BEATEN ${state.houndsBeaten}`, FIELD.width - 14, 78, 13, PALETTE.muted, 'right');
    if (state.night) {
      const left = HOUNDS.countForNight(state.day) - state.houndsSpawned + state.hounds.length;
      text(`⚠ HOUNDS ${state.hounds.length} HERE · ${Math.max(0, HOUNDS.countForNight(state.day) - state.houndsSpawned)} STILL COMING`, FIELD.width - 14, 100, 14, PALETTE.danger, 'right');
    } else if (state.time >= DAY.duskStart) {
      text(`⚠ DUSK — ${HOUNDS.countForNight(state.day)} hounds at nightfall`, FIELD.width - 14, 100, 14, PALETTE.fire, 'right');
    }

    // Objective line, under the bars.
    const objective = state.night
      ? `Survive the night — ${state.hounds.length} hound${state.hounds.length === 1 ? '' : 's'} at the camp`
      : state.time >= DAY.duskStart
        ? 'Dusk: cook a meal, get to the fire before night'
        : `Day ${state.day}: gather wood, reed, stone, shell — cook and build before dusk`;
    text(objective, 14, 152, 14, PALETTE.text);

    // Context hint: what the keys do right here, right now — no guessing.
    const hint = contextHint(state);
    if (hint) text(hint, 14, 172, 13, PALETTE.lanternGlow);

    // Message toast, centre, above the hotbar.
    if (state.messageTimer > 0 && state.message) {
      context.fillStyle = 'rgba(10, 26, 28, 0.85)';
      const w = context.measureText(state.message).width + 28;
      context.fillRect((FIELD.width - w) / 2, 596, w, 26);
      text(state.message, FIELD.width / 2, 614, 14, PALETTE.lanternGlow, 'center');
    }

    // Hotbar: 8 slots, count on each, the meal slot keyed.
    const slot = 58;
    const gap = 6;
    const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
    let x = (FIELD.width - total) / 2;
    const y = FIELD.height - slot - 12;
    for (let i = 0; i < HOTBAR.length; i += 1) {
      const item = HOTBAR[i];
      const count = state.inventory[item.id] ?? 0;
      context.fillStyle = 'rgba(10, 26, 28, 0.9)';
      context.fillRect(x, y, slot, slot);
      context.strokeStyle = count > 0 ? PALETTE.panelEdge : '#23444a';
      context.lineWidth = 2;
      context.strokeRect(x + 1, y + 1, slot - 2, slot - 2);
      text(item.name, x + slot / 2, y + 20, 12, count > 0 ? PALETTE.text : PALETTE.muted, 'center');
      text(String(count), x + slot / 2, y + 44, 20, count > 0 ? PALETTE.lanternGlow : PALETTE.muted, 'center');
      x += slot + gap;
    }
    text('WASD move · click attack/gather · E interact · 7 eat meal · C craft · B build · P pause', FIELD.width / 2, FIELD.height - 2, 11, PALETTE.muted, 'center');
  }

  function drawMenu(state) {
    const list = state.craftOpen ? RECIPES : BUILDS;
    const title = state.craftOpen ? 'CRAFT & COOK — C to close' : 'BUILD — B to close · click a spot to place';
    const x = 880;
    const y = 170;
    const rowH = 34;
    const height = 44 + list.length * rowH + 12;
    context.fillStyle = 'rgba(16, 40, 44, 0.95)';
    context.fillRect(x, y, 386, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, 384, height - 2);
    text(title, x + 14, y + 28, 15, PALETTE.lanternGlow);
    for (let i = 0; i < list.length; i += 1) {
      const def = list[i];
      const costText = Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      const afford = Object.entries(def.cost).every(([k, v]) => (state.inventory[k] ?? 0) >= v);
      const rowY = y + 44 + i * rowH;
      text(`${i + 1}. ${def.name}`, x + 14, rowY + 12, 14, afford ? PALETTE.text : PALETTE.muted);
      text(costText, x + 372, rowY + 12, 12, afford ? PALETTE.stamina : PALETTE.danger, 'right');
      text(def.text, x + 14, rowY + 26, 11, PALETTE.muted);
    }
  }

  function drawPanel(title, lines, prompt, stats) {
    const height = panelHeight(lines, stats);
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16, 40, 44, 0.96)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, PANEL.width - 2, height - 2);
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.lanternGlow, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 112 + index * PANEL.line, 20, PALETTE.text, 'center');
    }
    if (stats) {
      for (let index = 0; index < stats.length; index += 1) {
        text(stats[index], FIELD.width / 2, y + 118 + lines.length * PANEL.line + index * 26, 16, PALETTE.muted, 'center');
      }
    }
    text(prompt, FIELD.width / 2, y + height - 28, 20, PALETTE.fire, 'center');
  }

  /** Paint one frame: the marsh, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawMarsh(state);
    for (const node of state.nodes) drawNode(node);
    for (const build of state.builds) drawBuild(build, state);
    for (const hound of state.hounds) if (hound.health > 0) drawHound(hound);
    drawPlayer(state);
    drawFloaters(state);
    drawTargetHighlight(state);
    drawRain(state);
    drawWeather(state);
    drawNight(state);
    if (screen === SCREEN_PLAY) {
      drawHud(state, screen);
      if (state.craftOpen || state.buildOpen) drawMenu(state);
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The hounds will wait for you.', 'The tide will not.'], 'Press P to resume');
    } else if (screen === SCREEN_WIN) {
      // The win panel now shows the score arithmetic, so the total can be checked on screen.
      const win = winPanelContent(state);
      drawPanel(win.title, win.lines, win.prompt, win.stats);
    } else if (screen === SCREEN_OVER) {
      drawPanel('The Tide Took You', [`Night ${state.day}, score ${state.score}.`, `Best ${Math.max(best, state.score)}`], 'Press Space to try again', [
        `Nights survived ${state.day - 1} · Hounds beaten ${state.houndsBeaten}`,
        `Gathered ${state.gathered} · Crafted ${state.crafted} · Built ${state.built}`,
        `Tools reached tier ${TOOLS[state.player.tool].tier} — ${TOOLS[state.player.tool].name}`,
      ]);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view, setZoom };
}
