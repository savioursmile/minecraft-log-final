'use strict';

/**
 * screenshot-server.js
 * 
 * A lightweight HTTP server that renders a first-person view of the mineflayer
 * bot using prismarine-viewer and serves it as a PNG on GET /screenshot.
 * 
 * Your main bot's fetchScreenshot() already calls SCREENSHOT_URL — point that
 * env var at this server (e.g. http://localhost:3100/screenshot).
 * 
 * Setup:
 *   npm install mineflayer prismarine-viewer express
 *   node screenshot-server.js
 * 
 * Env vars (optional):
 *   SCREENSHOT_PORT   — port to listen on            (default: 3100)
 *   SCREENSHOT_SECRET — shared secret for auth        (default: none)
 *   MC_HOST           — Minecraft server host         (default: localhost)
 *   MC_PORT           — Minecraft server port         (default: 25565)
 *   MC_USERNAME       — bot username / email          (default: ScreenBot)
 *   MC_VERSION        — game version e.g. "1.20.1"   (default: auto)
 */

const express    = require('express');
const mineflayer = require('mineflayer');
const { mineflayer: viewer } = require('prismarine-viewer');

const PORT            = parseInt(process.env.SCREENSHOT_PORT  || '3100', 10);
const SECRET          = process.env.SCREENSHOT_SECRET || null;
const MC_HOST         = process.env.MC_HOST     || 'localhost';
const MC_PORT         = parseInt(process.env.MC_PORT || '25565', 10);
const MC_USERNAME     = process.env.MC_USERNAME || 'ScreenBot';
const MC_VERSION      = process.env.MC_VERSION  || undefined;

// ─── Bot setup ────────────────────────────────────────────────────────────────

let bot       = null;
let viewerApp = null;   // prismarine-viewer viewer instance
let lastFrame = null;   // Buffer of the most recent PNG frame
let botReady  = false;

function createBot() {
  console.log(`[screenshot] Connecting to ${MC_HOST}:${MC_PORT} as ${MC_USERNAME}…`);

  bot = mineflayer.createBot({
    host:     MC_HOST,
    port:     MC_PORT,
    username: MC_USERNAME,
    version:  MC_VERSION,
    auth:     'offline',        // change to 'microsoft' for online-mode servers
  });

  bot.once('spawn', () => {
    botReady = true;
    console.log('[screenshot] Bot spawned, starting viewer…');

    // prismarine-viewer starts a local viewer on an internal port; we grab
    // frames from it rather than exposing it publicly.
    viewerApp = viewer(bot, {
      port:      PORT + 1,   // internal viewer port (not exposed)
      firstPerson: true,
    });

    // Poll frames every second so lastFrame is always fresh
    setInterval(captureFrame, 1000);
  });

  bot.on('end',   (reason) => { botReady = false; console.log('[screenshot] Bot disconnected:', reason); setTimeout(createBot, 5000); });
  bot.on('error', (err)    => { console.error('[screenshot] Bot error:', err.message); });
}

// ─── Frame capture ────────────────────────────────────────────────────────────

async function captureFrame() {
  if (!viewerApp?.screenshot) return;
  try {
    // prismarine-viewer exposes a screenshot() method that returns a PNG buffer
    lastFrame = await viewerApp.screenshot();
  } catch (err) {
    console.error('[screenshot] Capture failed:', err.message);
  }
}

// ─── HTTP server ──────────────────────────────────────────────────────────────

const app = express();

// Optional shared-secret auth (same header your fetchScreenshot() sends)
function checkSecret(req, res, next) {
  if (!SECRET) return next();
  const provided = req.headers['x-secret'];
  if (provided !== SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

/**
 * GET /screenshot
 * Returns a PNG image of the bot's current first-person view.
 * Query params:
 *   ?fresh=1  — wait up to 3 s for a brand-new frame before responding
 */
app.get('/screenshot', checkSecret, async (req, res) => {
  if (!botReady) {
    return res.status(503).json({ error: 'Bot is not connected yet.' });
  }

  // If the caller wants a guaranteed-fresh frame, do one immediate capture
  if (req.query.fresh === '1') {
    await captureFrame();
  }

  if (!lastFrame) {
    // No frame yet — try once more and wait briefly
    await captureFrame();
    await new Promise(r => setTimeout(r, 2000));
  }

  if (!lastFrame) {
    return res.status(503).json({ error: 'No frame available yet — try again shortly.' });
  }

  res.set('Content-Type', 'image/png');
  res.set('Cache-Control', 'no-cache');
  res.send(lastFrame);
});

/**
 * GET /health
 * Simple health-check used by uptime monitors / your bot's /serverinfo.
 */
app.get('/health', (_req, res) => {
  res.json({
    ok:       botReady,
    username: MC_USERNAME,
    server:   `${MC_HOST}:${MC_PORT}`,
    hasFrame: !!lastFrame,
  });
});

app.listen(PORT, () => {
  console.log(`[screenshot] HTTP server listening on port ${PORT}`);
  console.log(`[screenshot]   GET /screenshot  — PNG frame`);
  console.log(`[screenshot]   GET /health      — status JSON`);
  createBot();
});