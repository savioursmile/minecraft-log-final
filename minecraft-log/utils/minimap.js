'use strict';

// Generates a top-down minimap image from the bot's known world data.
// Requires: npm install canvas
// Returns a Buffer (PNG) ready to send as a Discord attachment.

const TILE  = 6;    // pixels per block
const RANGE = 32;   // blocks in each direction from bot
const SIZE  = (RANGE * 2 + 1) * TILE; // canvas size in pixels

// Block colour map — expand as needed
const BLOCK_COLORS = {
  air:           null,
  grass_block:   '#5a8a3c',
  grass:         '#4a7a2c',
  dirt:          '#8B5E3C',
  stone:         '#888888',
  cobblestone:   '#777777',
  sand:          '#e0d08a',
  gravel:        '#999080',
  water:         '#3a6eaa',
  lava:          '#cf4a00',
  wood:          '#8B6914',
  log:           '#5C3D11',
  leaves:        '#2d6e1e',
  snow:          '#f0f0f0',
  ice:           '#aaddff',
  netherrack:    '#8B2020',
  soul_sand:     '#5a4030',
  glowstone:     '#ffdd66',
  obsidian:      '#1a0a2e',
  bedrock:       '#333333',
  planks:        '#a0762a',
  chest:         '#a06020',
  furnace:       '#777777',
  crafting_table:'#8B4513',
  diamond_ore:   '#44cccc',
  iron_ore:      '#d4a060',
  gold_ore:      '#ffd700',
  coal_ore:      '#333333',
  default:       '#606060',
};

function getBlockColor(blockName) {
  if (!blockName || blockName === 'air') return null;
  for (const [key, color] of Object.entries(BLOCK_COLORS)) {
    if (blockName.includes(key)) return color;
  }
  return BLOCK_COLORS.default;
}

async function generateMinimap(bot) {
  const { createCanvas } = require('canvas');
  const canvas = createCanvas(SIZE, SIZE);
  const ctx    = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, SIZE, SIZE);

  const botPos = bot.entity?.position;
  if (!botPos) {
    // No position yet — return a blank map with message
    ctx.fillStyle = '#ffffff';
    ctx.font = '14px sans-serif';
    ctx.fillText('Bot position unknown', 10, SIZE / 2);
    return canvas.toBuffer('image/png');
  }

  const bx = Math.floor(botPos.x);
  const by = Math.floor(botPos.y);
  const bz = Math.floor(botPos.z);

  // Draw terrain — scan top-down, find highest non-air block
  for (let dx = -RANGE; dx <= RANGE; dx++) {
    for (let dz = -RANGE; dz <= RANGE; dz++) {
      const wx = bx + dx;
      const wz = bz + dz;

      // Find the topmost solid block within ±8 Y of bot
      let color = '#2a2a3e'; // default underground colour
      for (let dy = 8; dy >= -8; dy--) {
        try {
          const block = bot.blockAt({ x: wx, y: by + dy, z: wz });
          if (block && block.name !== 'air') {
            color = getBlockColor(block.name) ?? '#606060';
            break;
          }
        } catch { /* block not loaded */ }
      }

      if (color) {
        const px = (dx + RANGE) * TILE;
        const pz = (dz + RANGE) * TILE;
        ctx.fillStyle = color;
        ctx.fillRect(px, pz, TILE, TILE);
      }
    }
  }

  // Draw grid lines (subtle)
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= RANGE * 2 + 1; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i * TILE, 0); ctx.lineTo(i * TILE, SIZE);
    ctx.moveTo(0, i * TILE); ctx.lineTo(SIZE, i * TILE);
    ctx.stroke();
  }

  // Draw other players
  const players = Object.values(bot.players ?? {}).filter(p => p.username !== bot.username);
  for (const p of players) {
    const entity = Object.values(bot.entities ?? {}).find(e => e.username === p.username);
    if (!entity?.position) continue;
    const px = Math.round((entity.position.x - bx + RANGE) * TILE);
    const pz = Math.round((entity.position.z - bz + RANGE) * TILE);
    if (px < 0 || px >= SIZE || pz < 0 || pz >= SIZE) continue;

    // Red dot for other players
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.arc(px + TILE / 2, pz + TILE / 2, TILE, 0, Math.PI * 2);
    ctx.fill();

    // Name label
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${TILE * 2}px sans-serif`;
    ctx.fillText(p.username, px + TILE + 2, pz + TILE);
  }

  // Draw bot (white dot in centre)
  const cx = RANGE * TILE;
  const cz = RANGE * TILE;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + TILE / 2, cz + TILE / 2, TILE + 1, 0, Math.PI * 2);
  ctx.fill();

  // Bot direction indicator
  const yaw = bot.entity?.yaw ?? 0;
  const arrowLen = TILE * 3;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + TILE / 2, cz + TILE / 2);
  ctx.lineTo(
    cx + TILE / 2 + Math.sin(-yaw) * arrowLen,
    cz + TILE / 2 - Math.cos(-yaw) * arrowLen,
  );
  ctx.stroke();

  // Coords label bottom-left
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, SIZE - 22, SIZE, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '11px monospace';
  ctx.fillText(`X:${bx}  Y:${by}  Z:${bz}  |  ${players.length} player${players.length !== 1 ? 's' : ''} nearby`, 4, SIZE - 6);

  return canvas.toBuffer('image/png');
}

module.exports = { generateMinimap };