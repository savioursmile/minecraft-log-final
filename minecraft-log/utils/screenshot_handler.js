'use strict';

// utils/screenshot_handler.js
// Isometric 3D world renderer using canvas only — no browser, no WebGL.
// npm install canvas

const BLOCK_COLORS = {
  air:            null,
  grass_block:    { top: '#5a8a3c', side: '#8B5E3C' },
  grass:          { top: '#4a7a2c', side: '#4a7a2c' },
  dirt:           { top: '#8B5E3C', side: '#7a5030' },
  stone:          { top: '#888888', side: '#707070' },
  cobblestone:    { top: '#777777', side: '#666666' },
  sand:           { top: '#e0d08a', side: '#c8b870' },
  gravel:         { top: '#999080', side: '#887870' },
  water:          { top: '#3a6eaa', side: '#2a5e9a', alpha: 0.85 },
  lava:           { top: '#cf4a00', side: '#af3a00' },
  log:            { top: '#5C3D11', side: '#7a5520' },
  oak_log:        { top: '#5C3D11', side: '#7a5520' },
  birch_log:      { top: '#7a7040', side: '#a0a060' },
  leaves:         { top: '#2d6e1e', side: '#256018', alpha: 0.9 },
  oak_leaves:     { top: '#2d6e1e', side: '#256018', alpha: 0.9 },
  birch_leaves:   { top: '#6a8a30', side: '#5a7828', alpha: 0.9 },
  snow:           { top: '#f0f0f0', side: '#d8d8d8' },
  ice:            { top: '#aaddff', side: '#88ccee', alpha: 0.8 },
  netherrack:     { top: '#8B2020', side: '#6a1818' },
  soul_sand:      { top: '#5a4030', side: '#4a3020' },
  glowstone:      { top: '#ffdd66', side: '#ddbb44' },
  obsidian:       { top: '#1a0a2e', side: '#120820' },
  bedrock:        { top: '#333333', side: '#222222' },
  planks:         { top: '#a0762a', side: '#8a6020' },
  oak_planks:     { top: '#a0762a', side: '#8a6020' },
  birch_planks:   { top: '#c8b87a', side: '#b0a060' },
  chest:          { top: '#a06020', side: '#8a5010' },
  furnace:        { top: '#777777', side: '#666666' },
  crafting_table: { top: '#8B4513', side: '#7a3a10' },
  diamond_ore:    { top: '#44cccc', side: '#339999' },
  iron_ore:       { top: '#d4a060', side: '#b08040' },
  gold_ore:       { top: '#ffd700', side: '#ccaa00' },
  coal_ore:       { top: '#444444', side: '#333333' },
  tnt:            { top: '#cc3333', side: '#aa2222' },
  bookshelf:      { top: '#a0762a', side: '#8a6020' },
  torch:          { top: '#ffcc44', side: '#ffcc44' },
  default:        { top: '#606060', side: '#505050' },
};

function getBlockColors(name) {
  if (!name || name === 'air') return null;
  for (const [key, val] of Object.entries(BLOCK_COLORS)) {
    if (key === 'default') continue;
    if (name.includes(key)) return val;
  }
  return BLOCK_COLORS.default;
}

// Darken a hex color by a factor (0-1)
function darken(hex, factor) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const d = (c) => Math.max(0, Math.floor(c * factor)).toString(16).padStart(2, '0');
  return `#${d(r)}${d(g)}${d(b)}`;
}

async function generateScreenshot(bot) {
  const { createCanvas } = require('canvas');

  const RANGE    = 24;   // blocks in each direction
  const TILE_W   = 16;   // isometric tile width  (must be even)
  const TILE_H   = 8;    // isometric tile height (half of width)
  const TILE_D   = 10;   // block face depth (side height)
  const Y_LAYERS = 6;    // how many layers above/below bot to render

  // Canvas size — isometric projection of a RANGE*2+1 grid
  const ISO_W = (RANGE * 2 + 2) * TILE_W;
  const ISO_H = (RANGE * 2 + 2) * TILE_H + Y_LAYERS * TILE_D + 80;
  const canvas = createCanvas(ISO_W, ISO_H);
  const ctx    = canvas.getContext('2d');

  // Sky gradient background
  const sky = ctx.createLinearGradient(0, 0, 0, ISO_H);
  sky.addColorStop(0,   '#1a2a4a');
  sky.addColorStop(0.5, '#2a5a8a');
  sky.addColorStop(1,   '#4a8aaa');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ISO_W, ISO_H);

  const botPos = bot.entity?.position;
  if (!botPos) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Bot position unknown', 20, ISO_H / 2);
    return canvas.toBuffer('image/png');
  }

  const bx = Math.floor(botPos.x);
  const by = Math.floor(botPos.y);
  const bz = Math.floor(botPos.z);

  // Convert world coords to isometric screen coords
  // Origin is top-centre of canvas
  const originX = ISO_W / 2;
  const originY = ISO_H * 0.35;

  function toIso(dx, dy, dz) {
    const sx = (dx - dz) * (TILE_W / 2);
    const sy = (dx + dz) * (TILE_H / 2) - dy * TILE_D;
    return { x: originX + sx, y: originY + sy };
  }

  // Collect all visible blocks — scan from far to near for painter's algorithm
  const blocks = [];

  for (let dy = -Y_LAYERS; dy <= 2; dy++) {
    for (let dx = -RANGE; dx <= RANGE; dx++) {
      for (let dz = -RANGE; dz <= RANGE; dz++) {
        try {
          const block = bot.blockAt({ x: bx + dx, y: by + dy, z: bz + dz });
          if (!block || block.name === 'air') continue;
          const colors = getBlockColors(block.name);
          if (!colors) continue;
          blocks.push({ dx, dy, dz, colors });
        } catch {}
      }
    }
  }

  // Sort back-to-front for correct painter's algorithm in isometric view
  blocks.sort((a, b) => (a.dx + a.dz - a.dy * 0.1) - (b.dx + b.dz - b.dy * 0.1));

  // Draw each block as 3 faces: top, left side, right side
  for (const { dx, dy, dz, colors } of blocks) {
    const { x, y } = toIso(dx, dy, dz);
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    const alpha = colors.alpha ?? 1;

    ctx.globalAlpha = alpha;

    // Top face
    ctx.fillStyle = colors.top;
    ctx.beginPath();
    ctx.moveTo(x,      y);
    ctx.lineTo(x + hw, y + hh);
    ctx.lineTo(x,      y + TILE_H);
    ctx.lineTo(x - hw, y + hh);
    ctx.closePath();
    ctx.fill();
    // Top face edge
    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
    ctx.lineWidth = 0.3;
    ctx.stroke();

    // Left face (darker)
    const leftColor = darken(colors.side, 0.7);
    ctx.fillStyle = leftColor;
    ctx.beginPath();
    ctx.moveTo(x - hw, y + hh);
    ctx.lineTo(x,      y + TILE_H);
    ctx.lineTo(x,      y + TILE_H + TILE_D);
    ctx.lineTo(x - hw, y + hh + TILE_D);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 0.3;
    ctx.stroke();

    // Right face (even darker)
    const rightColor = darken(colors.side, 0.55);
    ctx.fillStyle = rightColor;
    ctx.beginPath();
    ctx.moveTo(x,      y + TILE_H);
    ctx.lineTo(x + hw, y + hh);
    ctx.lineTo(x + hw, y + hh + TILE_D);
    ctx.lineTo(x,      y + TILE_H + TILE_D);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 0.3;
    ctx.stroke();
  }

  ctx.globalAlpha = 1;

  // Draw other players
  const players = Object.values(bot.players ?? {}).filter(p => p.username !== bot.username);
  for (const p of players) {
    const entity = Object.values(bot.entities ?? {}).find(e => e.username === p.username);
    if (!entity?.position) continue;
    const dx = entity.position.x - bx;
    const dz = entity.position.z - bz;
    const dy = entity.position.y - by;
    const { x, y } = toIso(dx, dy, dz);

    // Player marker
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Name tag
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.font = 'bold 11px sans-serif';
    const tw = ctx.measureText(p.username).width;
    ctx.fillRect(x - tw / 2 - 3, y - 20, tw + 6, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p.username, x - tw / 2, y - 9);
  }

  // Draw bot marker at centre
  const { x: bsx, y: bsy } = toIso(0, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bsx, bsy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5865f2';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Direction arrow
  const yaw = bot.entity?.yaw ?? 0;
  const arrowLen = 18;
  ctx.strokeStyle = '#5865f2';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bsx, bsy);
  ctx.lineTo(bsx + Math.sin(-yaw) * arrowLen, bsy - Math.cos(-yaw) * arrowLen);
  ctx.stroke();

  // HUD bar at bottom
  const hudH = 36;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, ISO_H - hudH, ISO_W, hudH);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(
    `X: ${bx}   Y: ${by}   Z: ${bz}   |   ${players.length} player${players.length !== 1 ? 's' : ''} nearby   |   Ping: ${bot.player?.ping ?? 'n/a'}ms`,
    12, ISO_H - 12
  );

  return canvas.toBuffer('image/png');
}

module.exports = { generateScreenshot };