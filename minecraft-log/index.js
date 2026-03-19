'use strict';

const {
 Client, GatewayIntentBits, REST, Routes,
 Collection, EmbedBuilder,
} = require('discord.js');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const express = require('express');
const mineflayer = require('mineflayer');
const crypto = require('crypto');

// ─── discord-player ────────────────────────────────────────────────────────────
const { Player } = require('discord-player');

// ─── Load env ──────────────────────────────────────────────────────────────────
const envPath = path.join(__dirname, '.env');
dotenv.config({ path: fs.existsSync(envPath) ? envPath : undefined });

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const MC_HOST = process.env.HOST || 'your-server-ip';
const MC_PORT = parseInt(process.env.PORT) || 25565;
const MC_VERSION = process.env.MC_VERSION || false;
const MC_USER = process.env.USERNAME || 'AFKBot';
const MC_PASS = process.env.PASSWORD || '';
const MC_AUTH = process.env.AUTH || 'offline';
const PORT = process.env.DASHBOARD_PORT || 3000;
const PREFIX = '?';

// GitHub OAuth
const GH_CLIENT_ID = process.env.GITHUB_CLIENT_ID;
const GH_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET;
const GH_ALLOWED_USER = 'savioursmile';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const CLI_SECRET = process.env.CLI_SECRET || '';

for (const [k, v] of [['TOKEN', TOKEN], ['CLIENT_ID', CLIENT_ID], ['GUILD_ID', GUILD_ID]]) {
 if (!v) { console.error(`[FATAL] Missing ${k}`); process.exit(1); }
}
if (!GH_CLIENT_ID || !GH_CLIENT_SECRET) {
 console.warn('[WARN] GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET not set — shell will be locked.');
}

// ─── Data directory ────────────────────────────────────────────────────────────
const DATA_DIR = path.join(__dirname, 'data');
const MC_STATE_FILE = path.join(DATA_DIR, 'mc_autostart.json'); // FIX #2: defined at module scope
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ─── Lazy-loaded modules ───────────────────────────────────────────────────────
const { getConfig } = require('./commands/setup/setup');
const { resolveDisplayName, resolveDiscordId } = require('./commands/setup/user_assign');
const { addAchievement } = require('./utils/levels');
const { recordKill, recordDeath, sessionStart, sessionEnd } = require('./utils/playerStats');
const { applyLevelRole } = require('./utils/levelRoles');

// ─── In-memory log + SSE ──────────────────────────────────────────────────────
const MAX_LOGS = 500;
const logs = [];
const sseClients = [];

function pushLog(level, tag, message) {
 const entry = { level, tag, message, time: new Date().toISOString() };
 logs.push(entry);
 if (logs.length > MAX_LOGS) logs.shift();
 (level === 'error' ? console.error : console.log)(`[${tag}] ${message}`);
 const data = JSON.stringify(entry);
 for (let i = sseClients.length - 1; i >= 0; i--) {
 try { sseClients[i].write(`data: ${data}\n\n`); }
 catch (_) { sseClients.splice(i, 1); }
 }
 return entry;
}

// ─── Session store ─────────────────────────────────────────────────────────────
const sessions = new Map();

function createSession(user) {
 const token = crypto.randomBytes(32).toString('hex');
 const expires = Date.now() + 1000 * 60 * 60 * 24 * 7;
 sessions.set(token, { user, expires });
 return token;
}

function getSession(req) {
 const raw = req.headers.cookie ?? '';
 const match = raw.match(/(?:^|;\s*)session=([a-f0-9]+)/);
 if (!match) return null;
 const sess = sessions.get(match[1]);
 if (!sess || sess.expires < Date.now()) { sessions.delete(match[1]); return null; }
 return sess;
}

// FIX #10: Proactively purge expired sessions every hour to prevent Map leak
setInterval(() => {
 const now = Date.now();
 for (const [token, sess] of sessions) {
 if (sess.expires < now) sessions.delete(token);
 }
}, 1000 * 60 * 60);

function requireAuth(req, res, next) {
 // Allow CLI access via secret header
 if (CLI_SECRET && req.headers['x-cli-secret'] === CLI_SECRET) return next();

 if (getSession(req)) return next();
 if (req.headers.accept && req.headers.accept.includes('text/event-stream')) {
 res.status(401).end();
 } else {
 res.redirect('/login');
 }
}

// ─── Escape HTML ───────────────────────────────────────────────────────────────
function esc(s) {
 return String(s)
 .replace(/&/g,'&amp;').replace(/</g,'&lt;')
 .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── Express ──────────────────────────────────────────────────────────────────
const app = express();
app.use(express.json());

// ─── Login routes ─────────────────────────────────────────────────────────────
app.get('/login', (req, res) => {
  if (getSession(req)) return res.redirect('/');
  res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Login</title>
  <style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:sans-serif;background:#0f0f0f;color:#eee;display:flex;justify-content:center;padding-top:80px}
  .card{background:#1a1a1a;border:1px solid #333;border-radius:8px;padding:2rem;width:320px;display:flex;flex-direction:column;gap:1rem}
  h2{font-size:1.2rem;font-weight:500}input{padding:8px 10px;background:#111;border:1px solid #444;border-radius:4px;color:#eee;font-size:14px;width:100%}
  button{padding:9px;background:#5865f2;color:white;border:none;border-radius:4px;cursor:pointer;font-size:14px}
  button:hover{background:#4752c4}.err{color:#f87171;font-size:13px}</style></head>
  <body><div class="card"><h2>Dashboard Login</h2>
  ${req.query.error ? '<p class="err">Wrong password — try again.</p>' : ''}
  <form method="POST" action="/login">
    <div style="display:flex;flex-direction:column;gap:0.75rem">
      <input name="password" type="password" placeholder="Password" autofocus />
      <button type="submit">Login</button>
    </div>
  </form></div></body></html>`);
});

app.post('/login', express.urlencoded({ extended: false }), (req, res) => {
  const DASHBOARD_PASS = process.env.DASHBOARD_PASSWORD;
  if (!DASHBOARD_PASS) {
    // No password set — allow access (dev mode)
    const token = createSession('admin');
    res.setHeader('Set-Cookie', `session=${token}; HttpOnly; SameSite=Lax; Path=/`);
    return res.redirect('/');
  }
  if (req.body.password !== DASHBOARD_PASS) {
    return res.redirect('/login?error=1');
  }
  const token = createSession('admin');
  res.setHeader('Set-Cookie', `session=${token}; HttpOnly; SameSite=Lax; Path=/`);
  res.redirect('/');
});

app.get('/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  res.redirect('/login');
});

// ─── Minecraft bot controller ─────────────────────────────────────────────────
const mcBotController = (() => {
 const MIN_RECONNECT = 5_000;
 const MAX_RECONNECT = 60_000;

 let reconnectDelay = MIN_RECONNECT;
 let reconnectTimeout = null;
 let activeBot = null;
 let afkInterval = null;
 let lastError = null;
 let running = false;
 let destroying = false;

 function stopAFK() {
 clearInterval(afkInterval);
 afkInterval = null;
 }

 function startAFK(bot) {
 stopAFK();
 afkInterval = setInterval(() => {
 // FIX #9: Guard against stale interval firing for a replaced bot
 if (!bot?.entity || bot !== activeBot) return;
 try { bot.swingArm(); } catch (_) {}
 try {
 bot.look(
 bot.entity.yaw + (Math.random() - .5) * .1,
 bot.entity.pitch + (Math.random() - .5) * .05,
 false,
 );
 } catch (_) {}
 pushLog('mc', 'AFK', `Heartbeat — ping: ${bot.player?.ping ?? 'n/a'}ms`);
 }, 30_000);
 }

 async function destroyBot(bot, reason = 'reconnect') {
 if (!bot) return;
 await new Promise(resolve => {
 const done = () => { clearTimeout(timer); resolve(); };
 const timer = setTimeout(done, 5_000);
 bot.once('end', done);
 try { bot._client?.socket?.removeAllListeners('error'); } catch (_) {}
 try { bot.quit(reason); } catch (_) {}
 try { bot._client?.end(); } catch (_) {}
 });
 }

 function scheduleReconnect() {
 if (!running || reconnectTimeout) return;
 stopAFK();
 pushLog('warn', 'MC', `Reconnecting in ${reconnectDelay / 1000}s…`);
 reconnectTimeout = setTimeout(async () => {
 reconnectTimeout = null;
 if (!running) return;
 if (activeBot) {
 const old = activeBot;
 activeBot = null;
 await destroyBot(old, 'reconnect');
 }
 if (!running) return; // FIX #4: check again after the async destroyBot wait
 reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT);
 createBot();
 }, reconnectDelay);
 }

 function createBot() {
 pushLog('mc', 'MC', `Connecting to ${MC_HOST}:${MC_PORT} as ${MC_USER}…`);
 let bot;
 try {
 bot = mineflayer.createBot({
 host: MC_HOST,
 port: MC_PORT,
 username: MC_USER,
 password: MC_PASS || undefined,
 version: MC_VERSION || undefined,
 auth: MC_AUTH,
 hideErrors: true,
 });
 activeBot = bot;
 destroying = false;
 } catch (err) {
 pushLog('error', 'MC', `Failed to create bot: ${err.message}`);
 scheduleReconnect();
 return;
 }

 bot.once('spawn', () => {
 pushLog('mc', 'MC', 'Bot spawned.');
 reconnectDelay = MIN_RECONNECT;
 logStatusToDiscord('Bot Connected', `Connected to \`${MC_HOST}:${MC_PORT}\`.`, 0x57f287);
 startAFK(bot);
 });

 bot.on('chat', (username, message) => {
 if (username === bot.username) return;
 pushLog('mc', 'CHAT', `<${username}> ${message}`);
 if (message === '!ping') { try { bot.chat('Pong! '); } catch (_) {} }
 });

 bot.on('death', () => {
 pushLog('warn', 'MC', 'Bot died — respawning…');
 try { bot.respawn(); } catch (_) {}
 });

 // Catches EPIPE and all other socket errors.
 // Does NOT trigger reconnect — 'end' always fires after and handles it,
 // preventing a double-reconnect race condition.
 bot.on('error', (err) => {
 if (destroying) return;

 const SILENT_CODES = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT', 'EPIPE'];
 const SILENT_MSGS = ['socket closed', 'read ECONNRESET', 'write EPIPE'];
 const code = err.code ?? '';
 const message = err.message ?? '';

 if (SILENT_CODES.includes(code) || SILENT_MSGS.some(s => message.includes(s))) {
 const label = code === 'EPIPE'
 ? 'EPIPE — pipe broken (server closed connection while writing)'
 : `Connection error: ${message}`;
 pushLog('warn', 'MC', label);
 } else {
 pushLog('error', 'MC', `Bot error: ${message}`);
 logErrorToDiscord('MC', message);
 }

 lastError = message;
 });

 bot.on('kicked', (rawReason) => {
 const reason = sanitizeReason(rawReason);
 lastError = reason;
 const SILENT_KICKS = ['disconnect.timeout', 'disconnect.genericReason', 'disconnect.endOfStream'];
 if (SILENT_KICKS.some(k => reason.includes(k))) {
 pushLog('warn', 'MC', `Kicked (silent): ${reason}`);
 } else {
 pushLog('warn', 'MC', `Bot kicked: ${reason}`);
 logStatusToDiscord('Bot Kicked', `Kicked.\n**Reason:** ${reason}\n\nReconnecting…`, 0xffa500);
 }
 });

 // Single source of truth for reconnect logic.
 bot.on('end', (rawReason) => {
 const reason = lastError ?? sanitizeReason(rawReason ?? 'unknown');
 lastError = null;
 destroying = false;

 // Ignore stale events from a bot we've already replaced
 if (activeBot !== bot) return;
 activeBot = null;

 if (!running) {
 pushLog('info', 'MC', 'Bot disconnected (stopped by command).');
 return;
 }

 pushLog('warn', 'MC', `Bot disconnected: ${reason}`);
 logStatusToDiscord('Server Offline', `Bot disconnected.\n**Reason:** ${reason}\n\nReconnecting automatically.`, 0xed4245);
 scheduleReconnect();
 });

 bot.on('message', (jsonMsg) => {
 try {
 const msg = jsonMsg.toString();
 const kill = parseKill(msg); if (kill) return void logKill(kill);
 const death = parseDeath(msg); if (death) return void logDeath(death);
 const jm = msg.match(MC_JOIN_PATTERN); if (jm && jm[1] !== MC_USER) return void logMcJoinLeave(jm[1], 'join');
 const lm = msg.match(MC_LEAVE_PATTERN); if (lm && lm[1] !== MC_USER) return void logMcJoinLeave(lm[1], 'leave');
 const am = msg.match(MC_ADVANCEMENT_PATTERN); if (am) return void logAdvancement(am[1], am[2]);
 const cm = msg.match(MC_CHAT_PATTERN); if (cm && cm[1] !== MC_USER) return void logChat(cm[1], cm[2]);
 } catch (err) {
 const m = `Error handling message: ${err.message}`;
 pushLog('error', 'MC', m);
 logErrorToDiscord('MC', m);
 }
 });
 }

 return {
 isRunning() { return running; },

 sendChat(msg) {
 if (!activeBot) throw new Error('No active bot');
 activeBot.chat(msg);
 },

 getBot() { return activeBot; },

 // FIX #1 & #2: State file writes live inside the controller, not in a clientReady patch.
 // This guarantees every caller (shell, Discord command, autostart) persists state correctly.
 start() {
 if (running) return false;
 running = true;
 reconnectDelay = MIN_RECONNECT;
 try { fs.writeFileSync(MC_STATE_FILE, JSON.stringify({ running: true })); } catch (_) {}
 createBot();
 return true;
 },

 async stop() {
 if (!running) return false;
 running = false;
 destroying = true;
 // FIX #4: Cancel any pending reconnect timer immediately so it can't fire after stop()
 if (reconnectTimeout) { clearTimeout(reconnectTimeout); reconnectTimeout = null; }
 stopAFK();
 if (activeBot) {
 const old = activeBot;
 activeBot = null;
 await destroyBot(old, 'Stopped by command');
 }
 // FIX #3: Always reset destroying to false, even when stop() is called with no active bot
 destroying = false;
 try { fs.writeFileSync(MC_STATE_FILE, JSON.stringify({ running: false })); } catch (_) {}
 return true;
 },
 };
})();


// ── SSE stream ────────────────────────────────────────────────────────────────
app.get('/api/stream', requireAuth, (req, res) => {
 res.setHeader('Content-Type', 'text/event-stream');
 res.setHeader('Cache-Control', 'no-cache');
 res.setHeader('Connection', 'keep-alive');
 res.setHeader('X-Accel-Buffering', 'no');
 res.flushHeaders();
 res.write(': stream-open\n\n');
 res.write('event: init\ndata: ' + JSON.stringify({ t: Date.now(), backlog: logs.length }) + '\n\n');
 for (const entry of logs) res.write('data: ' + JSON.stringify(entry) + '\n\n');
 const keepAlive = setInterval(() => {
 try { res.write(': ping\n\n'); } catch (_) { clearInterval(keepAlive); }
 }, 20000);
 sseClients.push(res);
 req.on('close', () => {
 clearInterval(keepAlive);
 const i = sseClients.indexOf(res);
 if (i !== -1) sseClients.splice(i, 1);
 });
});

// ── Stats ─────────────────────────────────────────────────────────────────────
app.get('/api/stats', requireAuth, (_req, res) => res.json({
 running: mcBotController.isRunning(),
 total: logs.length,
 errors: logs.filter(l => l.level === 'error').length,
 warnings: logs.filter(l => l.level === 'warn').length,
 mc: logs.filter(l => l.level === 'mc').length,
}));

// FIX #11: /api/logs now always filters by `since` when provided, avoiding sending
// the entire buffer on every 1-second poll. The frontend already sends lastTimestamp
// after the first load; this ensures the server honours it correctly.
app.get('/api/logs', requireAuth, (req, res) => {
 const since = req.query.since ? new Date(req.query.since).getTime() : 0;
 const filtered = since ? logs.filter(l => new Date(l.time).getTime() > since) : [...logs];
 res.json(filtered);
});

// ── Discord command introspection ─────────────────────────────────────────────
app.get('/api/dc-commands', requireAuth, (_req, res) => {
 const cmds = [];
 for (const [name, cmd] of client.commands) {
 const options = cmd.data.options?.map(o => ({
 name: o.name,
 type: o.type,
 required: o.required ?? false,
 choices: o.choices ?? [],
 })) ?? [];
 cmds.push({ name, description: cmd.data.description ?? '', options });
 }
 res.json(cmds);
});

// ── Command endpoint ──────────────────────────────────────────────────────────
app.post('/api/command', requireAuth, async (req, res) => {
 const raw = (req.body?.input ?? '').trim();
 if (!raw) return res.json({ ok: false, error: 'empty' });

 if (raw.toLowerCase().startsWith('dc ') || raw.toLowerCase().startsWith('dc/')) {
 return handleDcCommand(raw.slice(raw.indexOf('/') === -1 ? 3 : raw.indexOf('/')), res);
 }

 const [cmd, ...argParts] = raw.split(/\s+/);
 const args = argParts.join(' ');

 switch (cmd.toLowerCase()) {
 case 'help':
 pushLog('info', 'SHELL', '─── Built-in commands ───────────────────────────────');
 pushLog('info', 'SHELL', ' start Start the Minecraft bot');
 pushLog('info', 'SHELL', ' stop Stop the Minecraft bot');
 pushLog('info', 'SHELL', ' status Show bot + log stats');
 pushLog('info', 'SHELL', ' say <msg> Send chat to MC server');
 pushLog('info', 'SHELL', ' clear Clear terminal');
 pushLog('info', 'SHELL', ' logs Show buffer info');
 pushLog('info', 'SHELL', ' dc /cmd [args] Run a Discord slash command');
 pushLog('info', 'SHELL', ' dc list List all loaded Discord commands');
 pushLog('info', 'SHELL', ' logout End your session');
 pushLog('info', 'SHELL', '─── dc arg types ────────────────────────────────────');
 pushLog('info', 'SHELL', ' @username Resolves to Discord user');
 pushLog('info', 'SHELL', ' #channel Resolves to Discord channel');
 pushLog('info', 'SHELL', ' "quoted string" Multi-word string argument');
 return res.json({ ok: true });

 case 'start':
 if (mcBotController.isRunning()) { pushLog('warn', 'SHELL', 'Bot is already running.'); }
 else { const ok = mcBotController.start(); pushLog('info', 'SHELL', ok ? 'Bot starting…' : 'Failed to start.'); }
 return res.json({ ok: true });

 case 'stop':
 if (!mcBotController.isRunning()) { pushLog('warn', 'SHELL', 'Bot is not running.'); }
 else { pushLog('info', 'SHELL', 'Stopping bot…'); await mcBotController.stop(); pushLog('info', 'SHELL', 'Bot stopped.'); }
 return res.json({ ok: true });

 case 'status': {
 const r = mcBotController.isRunning();
 const e = logs.filter(l => l.level === 'error').length;
 const w = logs.filter(l => l.level === 'warn').length;
 const m = logs.filter(l => l.level === 'mc').length;
 pushLog('info', 'SHELL', `Bot: ${r ? 'ONLINE ' : 'OFFLINE '}`);
 pushLog('info', 'SHELL', `Host: ${MC_HOST}:${MC_PORT} (${MC_USER})`);
 pushLog('info', 'SHELL', `Logs: ${logs.length} total · ${e} errors · ${w} warnings · ${m} MC events`);
 pushLog('info', 'SHELL', `Discord: ${client.commands.size} commands loaded`);
 return res.json({ ok: true });
 }

 case 'say':
 if (!args) { pushLog('warn', 'SHELL', 'Usage: say <message>'); return res.json({ ok: false }); }
 if (!mcBotController.isRunning()) { pushLog('warn', 'SHELL', 'Bot is offline — cannot send chat.'); return res.json({ ok: false }); }
 try { mcBotController.sendChat(args); pushLog('mc', 'CHAT', `[SHELL] ${args}`); }
 catch (err) { pushLog('error', 'SHELL', `say failed: ${err.message}`); }
 return res.json({ ok: true });

 case 'logs':
 pushLog('info', 'SHELL', `Buffer: ${logs.length} / ${MAX_LOGS} entries.`);
 return res.json({ ok: true });

 case 'clear':
 return res.json({ ok: true, clear: true });

 case 'logout':
 return res.json({ ok: true, logout: true });

 case 'dc':
 if (!args || args.trim() === 'list') {
 const names = [...client.commands.keys()].sort();
 pushLog('info', 'SHELL', `Loaded Discord commands (${names.length}):`);
 pushLog('info', 'SHELL', ' ' + names.map(n => '/' + n).join(' '));
 return res.json({ ok: true });
 }
 return handleDcCommand(args, res);

 default:
 pushLog('warn', 'SHELL', `Unknown command: "${cmd}" — type "help" for list.`);
 return res.json({ ok: false });
 }
});

// ── Discord command dispatcher ────────────────────────────────────────────────
async function handleDcCommand(rawArgs, res) {
 const stripped = rawArgs.startsWith('/') ? rawArgs.slice(1) : rawArgs;
 const tokens = tokenise(stripped);

 if (!tokens.length) {
 pushLog('warn', 'DC', 'Usage: dc /commandname [args]');
 return res.json({ ok: false });
 }

 const cmdName = tokens[0].toLowerCase();
 const argTokens = tokens.slice(1);

 if (cmdName === 'list') {
 const names = [...client.commands.keys()].sort();
 pushLog('info', 'SHELL', `Loaded Discord commands (${names.length}):`);
 for (let i = 0; i < names.length; i += 5)
 pushLog('info', 'SHELL', ' ' + names.slice(i, i + 5).map(n => '/' + n).join(' '));
 return res.json({ ok: true });
 }

 const command = client.commands.get(cmdName);
 if (!command) {
 pushLog('warn', 'DC', `Unknown Discord command: /${cmdName}`);
 return res.json({ ok: false });
 }

 const guild = client.guilds.cache.get(GUILD_ID);
 if (!guild) {
 pushLog('error', 'DC', 'Guild not found in cache.');
 return res.json({ ok: false });
 }

 const commandOptions = command.data.options ?? [];
 const resolvedOptions = {};
 const optionValues = {};

 for (let i = 0; i < commandOptions.length; i++) {
 const opt = commandOptions[i];
 const raw = argTokens[i];
 if (!raw) break;

 if (opt.type === 6 /* USER */) {
 const username = raw.replace(/^@/, '');
 const member = guild.members.cache.find(m =>
 m.user.username.toLowerCase() === username.toLowerCase() ||
 m.displayName.toLowerCase() === username.toLowerCase() ||
 m.user.id === username
 );
 if (!member) {
 pushLog('warn', 'DC', `Could not resolve user: ${raw} — try their exact Discord username.`);
 return res.json({ ok: false });
 }
 resolvedOptions[opt.name] = member.user;
 optionValues[opt.name] = { value: member.user.id, user: member.user, member };
 } else if (opt.type === 7 /* CHANNEL */) {
 const chanName = raw.replace(/^#/, '');
 const channel = guild.channels.cache.find(c =>
 c.name.toLowerCase() === chanName.toLowerCase() || c.id === chanName
 );
 if (!channel) {
 pushLog('warn', 'DC', `Could not resolve channel: ${raw}`);
 return res.json({ ok: false });
 }
 optionValues[opt.name] = { value: channel.id, channel };
 } else if (opt.type === 8 /* ROLE */) {
 const roleName = raw.replace(/^@/, '');
 const role = guild.roles.cache.find(r =>
 r.name.toLowerCase() === roleName.toLowerCase() || r.id === roleName
 );
 if (!role) {
 pushLog('warn', 'DC', `Could not resolve role: ${raw}`);
 return res.json({ ok: false });
 }
 optionValues[opt.name] = { value: role.id, role };
 } else {
 const isLast = i === commandOptions.length - 1;
 const strValue = isLast ? argTokens.slice(i).join(' ') : raw;
 optionValues[opt.name] = { value: strValue };
 }
 }

 const config = getConfig(GUILD_ID);
 const channelId = config.errorLogChannelId || guild.channels.cache.find(c => c.isTextBased())?.id;
 const channel = channelId ? client.channels.cache.get(channelId) : null;

 // FIX #12: bot may not be a guild member; fall back to null safely
 const botMember = guild.members.cache.get(client.user.id) ?? null;

 const mockInteraction = {
 commandName: cmdName,
 guildId: GUILD_ID,
 guild,
 channel,
 channelId,
 user: client.user,
 member: botMember,
 replied: false,
 deferred: false,
 isChatInputCommand: () => true,

 options: {
 get: (name) => optionValues[name]?.value ?? null,
 getUser: (name) => optionValues[name]?.user ?? null,
 getMember: (name) => optionValues[name]?.member ?? null,
 getChannel: (name) => optionValues[name]?.channel ?? null,
 getRole: (name) => optionValues[name]?.role ?? null,
 getString: (name) => String(optionValues[name]?.value ?? ''),
 getInteger: (name) => parseInt(optionValues[name]?.value) || 0,
 getNumber: (name) => parseFloat(optionValues[name]?.value) || 0,
 getBoolean: (name) => optionValues[name]?.value === 'true',
 },

 async _send(payload) {
 const content = typeof payload === 'string' ? payload : (payload.content ?? '');
 const embeds = payload.embeds ?? [];
 if (content) pushLog('info', 'DC', `[/${cmdName}] ${content}`);
 for (const embed of embeds) {
 const title = embed.data?.title ?? embed.title ?? '';
 const desc = embed.data?.description ?? embed.description ?? '';
 if (title) pushLog('info', 'DC', `[/${cmdName}] ${title}${desc ? ': ' + desc : ''}`);
 for (const f of (embed.data?.fields ?? embed.fields ?? []))
 pushLog('info', 'DC', `[/${cmdName}] ${f.name}: ${f.value}`);
 }
 if (channel && !payload?.ephemeral) {
 try { await channel.send(typeof payload === 'string' ? { content: payload } : payload); } catch (_) {}
 }
 },

 async reply(payload) {
 if (this.replied || this.deferred) return this.followUp(payload);
 this.replied = true;
 return this._send(payload);
 },

 async deferReply() {
 if (this.replied || this.deferred) return;
 this.deferred = true;
 pushLog('info', 'DC', `[/${cmdName}] Deferred…`);
 },

 async editReply(payload) {
 this.replied = true;
 return this._send(payload);
 },

 async followUp(payload) {
 return this._send(payload);
 },
 };

 try {
 pushLog('info', 'DC', `Executing /${cmdName} with args: ${argTokens.join(' ') || '(none)'}`);
 await command.execute(mockInteraction);
 pushLog('info', 'DC', `/${cmdName} completed.`);
 } catch (err) {
 pushLog('error', 'DC', `/${cmdName} failed: ${err.message}`);
 logErrorToDiscord('DC', `/${cmdName} failed: ${err.message}`, err.stack);
 }

 return res.json({ ok: true });
}

// FIX #6: tokenise now handles both double and single quoted strings
function tokenise(str) {
 const tokens = [];
 let cur = '', inQuote = false, quoteChar = '';
 for (const ch of str) {
 if ((ch === '"' || ch === "'") && !inQuote) { inQuote = true; quoteChar = ch; continue; }
 if (ch === quoteChar && inQuote) { inQuote = false; quoteChar = ''; continue; }
 if (ch === ' ' && !inQuote) { if (cur) { tokens.push(cur); cur = ''; } continue; }
 cur += ch;
 }
 if (cur) tokens.push(cur);
 return tokens;
}


// ─── Require dashboard + KB utils ─────────────────────────────────────────────
const { buildDashboard } = require('./utils/dashboard');
const { addEntry, deleteEntry, getAllEntries, findMatch, markUsed, getActiveCooldowns } = require('./utils/knowledgeBase');

// ── Dashboard ──────────────────────────────────────────────────────────────────
app.get('/', requireAuth, (req, res) => {
 const sess = getSession(req);
 const sessUser = sess ? sess.user : GH_ALLOWED_USER;
 res.send(buildDashboard(sessUser, MC_HOST, MC_PORT, MC_USER));
});

// ── Corrections page (public — linked from Discord button) ────────────────────
app.get('/corrections', requireAuth, (req, res) => {
 const sess = getSession(req);
 const sessUser = sess ? sess.user : GH_ALLOWED_USER;
 res.send(buildDashboard(sessUser, MC_HOST, MC_PORT, MC_USER));
});

// ── KB API ────────────────────────────────────────────────────────────────────
app.get('/api/kb', requireAuth, (_req, res) => {
 res.json(getAllEntries());
});

app.post('/api/kb', requireAuth, (req, res) => {
 const { question, wrongAnswer, correctAnswer, keywords, addedBy } = req.body;
 if (!question || !correctAnswer || !keywords?.length) return res.status(400).json({ error: 'Missing fields' });
 const entry = addEntry({ question, wrongAnswer, correctAnswer, keywords, addedBy: addedBy || 'dashboard' });
 pushLog('info', 'KB', `New entry added: "${question}" by ${addedBy}`);
 res.json(entry);
});

app.delete('/api/kb/:id', requireAuth, (req, res) => {
 const ok = deleteEntry(req.params.id);
 res.json({ ok });
});

// ── Cooldowns API ─────────────────────────────────────────────────────────────
app.get('/api/cooldowns', requireAuth, (_req, res) => {
 res.json(getActiveCooldowns());
});

// ── Moderation API ────────────────────────────────────────────────────────────
app.get('/api/moderation', requireAuth, (_req, res) => {
 const fs = require('fs');
 const path = require('path');
 const warnFile = path.join(__dirname, 'data', 'warnings.json');
 let raw = {};
 try { raw = JSON.parse(fs.readFileSync(warnFile, 'utf8')); } catch {}

 const guild = client.guilds.cache.get(GUILD_ID);
 const actions = [];

 for (const [uid, entries] of Object.entries(raw)) {
 const member = guild?.members.cache.get(uid);
 const username = member?.displayName ?? member?.user.username ?? uid;
 for (const e of entries) {
 actions.push({
 uid,
 user: username,
 type: e.type,
 reason: e.reason,
 mod: guild?.members.cache.get(e.moderator)?.displayName ?? e.moderator ?? 'Unknown',
 timestamp: e.timestamp,
 duration: e.duration || null,
 });
 }
 }

 // Sort newest first
 actions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

 // Active mutes: members currently timed out in Discord
 const activeMutes = [];
 if (guild) {
 for (const member of guild.members.cache.values()) {
 if (member.communicationDisabledUntilTimestamp && member.communicationDisabledUntilTimestamp > Date.now()) {
 const remaining = Math.ceil((member.communicationDisabledUntilTimestamp - Date.now()) / 60000);
 const total = 10; // assume 10 min max for progress display
 const elapsed = total - remaining;
 const lastMute = actions.find(a => a.uid === member.id && a.type === 'mute');
 activeMutes.push({
 uid: member.id,
 user: member.displayName,
 reason: lastMute?.reason || 'No reason',
 mod: lastMute?.mod || 'Unknown',
 remaining,
 progress: Math.min(100, Math.round((elapsed / total) * 100)),
 });
 }
 }
 }

 res.json({ actions, activeMutes });
});

// ── Extended stats (AI enabled state) ────────────────────────────────────────
app.get('/api/stats', requireAuth, (_req, res) => res.json({
 running: mcBotController.isRunning(),
 aiEnabled: aiState.enabled,
 total: logs.length,
 errors: logs.filter(l => l.level === 'error').length,
 warnings: logs.filter(l => l.level === 'warn').length,
 mc: logs.filter(l => l.level === 'mc').length,
}));

const { createProxyMiddleware } = require('http-proxy-middleware');
app.use('/viewer', createProxyMiddleware({ 
  target: `http://localhost:3002`, 
  changeOrigin: true,
  ws: true, // prismarine-viewer uses websockets
}));

app.get('/health', (_req, res) => res.json({
  bot: mcBotController.isRunning() ? 'running' : 'stopped',
  viewer: viewerStarted,
}));

app.listen(PORT, () => pushLog('info', 'HTTP', `Shell on port ${PORT} — auth via GitHub OAuth`));

// ─── Discord client ────────────────────────────────────────────────────────────
const client = new Client({
 intents: [
 GatewayIntentBits.Guilds,
 GatewayIntentBits.GuildMembers,
 GatewayIntentBits.GuildMessages,
 GatewayIntentBits.MessageContent,
 GatewayIntentBits.GuildVoiceStates, // required for music
 ],
});
client.commands = new Collection();

// ─── Music player ──────────────────────────────────────────────────────────────
const player = new Player(client);

(async () => {
 await player.extractors.loadDefault();
})().catch(err => pushLog('error', 'MUSIC', `Extractor load failed: ${err.message}`));

player.events.on('playerStart', (queue, track) => {
 pushLog('mc', 'MUSIC', `Now playing: ${track.title} by ${track.author}`);
 const ch = queue.metadata?.channel;
 if (ch) ch.send({ embeds: [
 new EmbedBuilder().setColor(0x57f287).setTitle(' Now Playing')
 .addFields(
 { name: 'Track', value: track.title, inline: true },
 { name: 'Author', value: track.author, inline: true },
 { name: 'Duration', value: track.duration, inline: true },
 )
 .setThumbnail(track.thumbnail)
 .setTimestamp(),
 ] }).catch(() => {});
});

player.events.on('emptyQueue', (queue) => {
 pushLog('info', 'MUSIC', 'Queue finished.');
 const ch = queue.metadata?.channel;
 if (ch) ch.send(' Queue finished — leaving voice channel.').catch(() => {});
});

player.events.on('playerError', (queue, error) => {
 pushLog('error', 'MUSIC', `Player error: ${error.message}`);
});

player.events.on('error', (queue, error) => {
 pushLog('error', 'MUSIC', `Queue error: ${error.message}`);
});

function loadCommands(dir) {
 for (const file of fs.readdirSync(dir, { withFileTypes: true })) {
 const filePath = path.join(dir, file.name);
 if (file.isDirectory()) { loadCommands(filePath); continue; }
 if (!file.name.endsWith('.js')) continue;
 try {
 const cmd = require(filePath);
 if (cmd?.data && cmd?.execute) {
 client.commands.set(cmd.data.name, cmd);
 pushLog('info', 'CMD', `Loaded: /${cmd.data.name}`);
 }
 } catch (err) {
 pushLog('error', 'CMD', `Failed to load ${file.name}: ${err.message}`);
 }
 }
}
loadCommands(path.join(__dirname, 'commands'));

// FIX #8: registerCommands wrapped so a failure doesn't silently prevent login
async function registerCommands() {
 const rest = new REST({ version: '10' }).setToken(TOKEN);
 try {
 pushLog('info', 'CMD', 'Registering slash commands…');
 await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: client.commands.map(c => c.data.toJSON()) });
 pushLog('info', 'CMD', 'Slash commands registered.');
 } catch (err) {
 // Log but do not rethrow — bot should still come online even if registration fails
 pushLog('error', 'CMD', `Failed to register commands: ${err.message}`);
 }
}

// ─── Utilities ─────────────────────────────────────────────────────────────────
const ENTITY_NAMES = new Set([
 'Zombie','Skeleton','Creeper','Spider','Cave Spider','Enderman','Witch','Blaze',
 'Ghast','Wither Skeleton','Wither','Ender Dragon','Elder Guardian','Guardian',
 'Shulker','Vindicator','Evoker','Ravager','Pillager','Vex','Phantom','Drowned',
 'Husk','Stray','Silverfish','Endermite','Slime','Magma Cube','Piglin','Hoglin',
 'Zoglin','Piglin Brute','Zombified Piglin','Wolf','Bee','Panda','Polar Bear',
 'Llama','Trader Llama','Iron Golem','Snow Golem','Bogged','Breeze',
]);

function classifyName(name) {
 const title = name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
 if (ENTITY_NAMES.has(title)) return 'Entity';
 if (/^[A-Za-z0-9_]{3,16}$/.test(name)) return 'Player';
 return 'Unknown';
}

async function sendToChannels(channelIds, embed) {
 for (const id of [...new Set(channelIds.filter(Boolean))]) {
 try { const ch = client.channels.cache.get(id); if (ch) await ch.send({ embeds: [embed] }); }
 catch (err) { pushLog('error', 'DC', `Failed to send to channel ${id}: ${err.message}`); }
 }
}

function extractReason(obj) {
 if (!obj || typeof obj !== 'object') return String(obj);
 if (typeof obj.text === 'string') return obj.text;
 if (typeof obj.translate === 'string') return obj.translate;
 if (obj.value !== undefined) return extractReason(obj.value);
 if (Array.isArray(obj.extra) && obj.extra.length) return extractReason(obj.extra[0]);
 return JSON.stringify(obj);
}

function sanitizeReason(reason) {
 try { return extractReason(typeof reason === 'string' ? JSON.parse(reason) : reason); }
 catch (_) { return String(reason ?? 'unknown'); }
}

async function logErrorToDiscord(tag, message, detail = null) {
 const config = getConfig(GUILD_ID);
 if (!config.errorLogChannelId) return;
 const ch = client.channels.cache.get(config.errorLogChannelId);
 if (!ch) return;
 try {
 const embed = new EmbedBuilder().setTitle('Bot Error').setColor(0xff4d4d)
 .addFields({ name: 'Source', value: `[${tag}]`, inline: true }, { name: 'Message', value: message.slice(0, 1024) });
 if (detail) embed.addFields({ name: 'Detail', value: String(detail).slice(0, 1024) });
 embed.setTimestamp();
 await ch.send({ embeds: [embed] });
 } catch (_) {}
}

async function logStatusToDiscord(title, description, color) {
 const config = getConfig(GUILD_ID);
 if (!config.errorLogChannelId) return;
 await sendToChannels([config.errorLogChannelId], new EmbedBuilder().setTitle(title).setDescription(description).setColor(color).setTimestamp());
}

// ─── Message patterns ──────────────────────────────────────────────────────────
const KILL_PATTERNS = [
 { regex: /^(.+?) was slain by (.+)$/, method: 'Slain' },
 { regex: /^(.+?) was shot by (.+)$/, method: 'Shot' },
 { regex: /^(.+?) was killed by (.+)$/, method: 'Killed' },
 { regex: /^(.+?) was blown up by (.+)$/, method: 'Blown up' },
 { regex: /^(.+?) was fireballed by (.+)$/, method: 'Fireballed' },
 { regex: /^(.+?) was impaled by (.+)$/, method: 'Impaled' },
 { regex: /^(.+?) got finished off by (.+)$/, method: 'Finished off' },
 { regex: /^(.+?) was pummeled by (.+)$/, method: 'Pummeled' },
 { regex: /^(.+?) was stabbed by (.+)$/, method: 'Stabbed' },
 { regex: /^(.+?) was roasted in dragon breath by (.+)$/, method: 'Dragon Breath' },
];

const DEATH_PATTERNS = [
 { regex: /^(.+?) fell from a high place$/, cause: 'Fell from a high place' },
 { regex: /^(.+?) fell off a ladder$/, cause: 'Fell off a ladder' },
 { regex: /^(.+?) fell off some vines$/, cause: 'Fell off vines' },
 { regex: /^(.+?) fell off some weeping vines$/, cause: 'Fell off weeping vines' },
 { regex: /^(.+?) fell off some twisting vines$/, cause: 'Fell off twisting vines' },
 { regex: /^(.+?) fell off scaffolding$/, cause: 'Fell off scaffolding' },
 { regex: /^(.+?) fell while climbing$/, cause: 'Fell while climbing' },
 { regex: /^(.+?) hit the ground too hard$/, cause: 'Hit the ground too hard' },
 { regex: /^(.+?) drowned$/, cause: 'Drowned' },
 { regex: /^(.+?) drowned whilst trying to escape (.+)$/, cause: 'Drowned (escaping)' },
 { regex: /^(.+?) burned to death$/, cause: 'Burned to death' },
 { regex: /^(.+?) was burnt to a crisp whilst fighting (.+)$/, cause: 'Burnt (fighting)' },
 { regex: /^(.+?) tried to swim in lava$/, cause: 'Swam in lava' },
 { regex: /^(.+?) tried to swim in lava to escape (.+)$/, cause: 'Swam in lava (escaping)' },
 { regex: /^(.+?) went up in flames$/, cause: 'Went up in flames' },
 { regex: /^(.+?) walked into fire whilst fighting (.+)$/, cause: 'Walked into fire' },
 { regex: /^(.+?) suffocated in a wall$/, cause: 'Suffocated in a wall' },
 { regex: /^(.+?) was squished too much$/, cause: 'Squished' },
 { regex: /^(.+?) was squashed by (.+)$/, cause: 'Squashed' },
 { regex: /^(.+?) was pricked to death$/, cause: 'Pricked to death' },
 { regex: /^(.+?) walked into a cactus whilst trying to escape (.+)$/, cause: 'Cactus' },
 { regex: /^(.+?) starved to death$/, cause: 'Starved to death' },
 { regex: /^(.+?) was struck by lightning$/, cause: 'Struck by lightning' },
 { regex: /^(.+?) was struck by lightning whilst fighting (.+)$/, cause: 'Struck by lightning (fighting)' },
 { regex: /^(.+?) discovered the floor was lava$/, cause: 'Floor was lava' },
 { regex: /^(.+?) walked into danger zone due to (.+)$/, cause: 'Danger zone' },
 { regex: /^(.+?) was killed by magic$/, cause: 'Killed by magic' },
 { regex: /^(.+?) was killed by (.+) using magic$/, cause: 'Killed by magic' },
 { regex: /^(.+?) froze to death$/, cause: 'Froze to death' },
 { regex: /^(.+?) was frozen to death by (.+)$/, cause: 'Frozen to death' },
 { regex: /^(.+?) was blown up by (.+) using (.+)$/, cause: 'Blown up' },
 { regex: /^(.+?) went off with a bang$/, cause: 'Exploded' },
 { regex: /^(.+?) was shot by a skull from (.+)$/, cause: 'Shot by skull' },
 { regex: /^(.+?) experienced kinetic energy$/, cause: 'Kinetic energy' },
 { regex: /^(.+?) experienced kinetic energy whilst trying to escape (.+)$/, cause: 'Kinetic energy (escaping)' },
 { regex: /^(.+?) didn't want to live in the same world as (.+)$/, cause: 'Killed themselves' },
 { regex: /^(.+?) was doomed to fall$/, cause: 'Doomed to fall' },
 { regex: /^(.+?) fell too far and was finished by (.+)$/, cause: 'Fell and finished off' },
 { regex: /^(.+?) was impaled on a stalagmite$/, cause: 'Impaled on stalagmite' },
 { regex: /^(.+?) was impaled on a stalagmite whilst fighting (.+)$/, cause: 'Impaled on stalagmite (fighting)' },
 { regex: /^(.+?) was stung to death$/, cause: 'Stung to death' },
 { regex: /^(.+?) was stung to death by (.+)$/, cause: 'Stung to death' },
 { regex: /^(.+?) was roasted in dragon breath$/, cause: 'Dragon breath' },
 { regex: /^(.+?) fell out of the world$/, cause: 'Fell out of the world' },
 { regex: /^(.+?) didn't want to live$/, cause: 'Void' },
];

const MC_JOIN_PATTERN = /^(\S+) joined the game$/;
const MC_LEAVE_PATTERN = /^(\S+) left the game$/;
const MC_ADVANCEMENT_PATTERN = /^(\S+) has (?:made the advancement|completed the challenge|reached the goal) \[(.+)\]$/;
const MC_CHAT_PATTERN = /^<(\S+)> (.+)$/;
const USING_SUFFIX = / using .+$/;

function parseKill(msg) {
 for (const p of KILL_PATTERNS) {
 const m = msg.match(p.regex);
 if (m) return { victim: m[1].trim().replace(USING_SUFFIX, ''), killer: m[2].trim().replace(USING_SUFFIX, ''), method: p.method };
 }
 return null;
}

function parseDeath(msg) {
 for (const p of DEATH_PATTERNS) {
 const m = msg.match(p.regex);
 if (m) return { victim: m[1].trim(), cause: p.cause };
 }
 return null;
}

// ─── Discord embed senders ─────────────────────────────────────────────────────
async function logDeath(death) {
 const config = getConfig(GUILD_ID); recordDeath(GUILD_ID, death.victim);
 if (!config.killLogChannelId) return;
 await sendToChannels([config.killLogChannelId], new EmbedBuilder().setTitle('Player Death').setColor(0x95a5a6)
 .addFields({ name: 'Player', value: resolveDisplayName(GUILD_ID, death.victim), inline: true }, { name: 'Cause', value: death.cause, inline: true }).setTimestamp());
}

async function logKill(kill) {
 const config = getConfig(GUILD_ID);
 const kT = classifyName(kill.killer), vT = classifyName(kill.victim);
 const kD = kT === 'Player' ? resolveDisplayName(GUILD_ID, kill.killer) : kill.killer;
 const vD = vT === 'Player' ? resolveDisplayName(GUILD_ID, kill.victim) : kill.victim;
 if (kT === 'Player') recordKill(GUILD_ID, kill.killer);
 if (vT === 'Player') recordDeath(GUILD_ID, kill.victim);
 if (!config.killLogChannelId) return;
 const color = kT === 'Player' && vT === 'Entity' ? 0xe67e22 : kT === 'Entity' && vT === 'Player' ? 0x9b59b6 : 0xe74c3c;
 await sendToChannels([config.killLogChannelId], new EmbedBuilder().setTitle('Kill Log').setColor(color)
 .addFields({ name: 'Killer', value: `${kD} (${kT})`, inline: true }, { name: 'Victim', value: `${vD} (${vT})`, inline: true }, { name: 'Method', value: kill.method, inline: true }).setTimestamp());
}

async function logMcJoinLeave(username, type) {
 const config = getConfig(GUILD_ID); const isJoin = type === 'join';
 if (isJoin) { sessionStart(GUILD_ID, username); }
 else { const d = sessionEnd(GUILD_ID, username); if (d) pushLog('info', 'SESSION', `${username} played for ${d}ms`); }
 if (!config.joinLeaveChannelId) return;
 await sendToChannels([config.joinLeaveChannelId], new EmbedBuilder().setTitle(isJoin ? 'Player Joined' : 'Player Left').setColor(isJoin ? 0x2ecc71 : 0xe74c3c)
 .addFields({ name: 'Minecraft Username', value: username, inline: true }, { name: 'Display Name', value: resolveDisplayName(GUILD_ID, username), inline: true }).setTimestamp());
}

async function logAdvancement(username, advancement) {
 const config = getConfig(GUILD_ID);
 if (config.advancementLogChannelId)
 await sendToChannels([config.advancementLogChannelId], new EmbedBuilder().setTitle('Advancement Unlocked').setColor(0xf1c40f)
 .addFields({ name: 'Player', value: resolveDisplayName(GUILD_ID, username), inline: true }, { name: 'Advancement', value: advancement, inline: true }).setTimestamp());
 const uid = resolveDiscordId(GUILD_ID, username);
 if (!uid) return;
 try {
 const result = addAchievement(GUILD_ID, uid, username, advancement);
 pushLog('info', 'LEVEL', `${username} → ${result.totalAchievements} achievements, Level ${result.newLevel}`);
 if (result.leveledUp && config.levelUpChannelId) {
 await sendToChannels([config.levelUpChannelId], new EmbedBuilder().setTitle('Level Up!').setColor(0x5865f2)
 .setDescription(`<@${uid}> leveled up!`)
 .addFields(
 { name: 'Minecraft User', value: username, inline: true },
 { name: 'Old Level', value: `${result.oldLevel}`, inline: true },
 { name: 'New Level', value: `**${result.newLevel}**`, inline: true },
 { name: 'Total Achievements',value: `${result.totalAchievements}`, inline: true },
 { name: 'Next Level At', value: `${result.nextThreshold} achievements`, inline: true },
 ).setTimestamp());
 const guild = client.guilds.cache.get(GUILD_ID);
 if (guild) await applyLevelRole(guild, uid, result.newLevel);
 }
 } catch (err) {
 const msg = `Failed to process level for ${username}: ${err.message}`;
 pushLog('error', 'LEVEL', msg); logErrorToDiscord('LEVEL', msg);
 }
}

async function logChat(username, message) {
 const config = getConfig(GUILD_ID); if (!config.chatLogChannelId) return;
 await sendToChannels([config.chatLogChannelId], new EmbedBuilder().setTitle('Chat').setColor(0x95a5a6)
 .addFields({ name: 'Player', value: resolveDisplayName(GUILD_ID, username), inline: true }, { name: 'Message', value: message }).setTimestamp());
}

// ─── Discord member logger ────────────────────────────────────────────────────
function registerMemberLogger() {
 client.on('guildMemberAdd', async (member) => {
 if (member.guild.id !== GUILD_ID) return;
 const config = getConfig(GUILD_ID); if (!config.joinLeaveChannelId) return;
 const ch = client.channels.cache.get(config.joinLeaveChannelId); if (!ch) return;
 await ch.send({ embeds: [new EmbedBuilder().setTitle('Member Joined').setColor(0x2ecc71)
 .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
 .addFields(
 { name: 'User', value: member.user.tag, inline: true },
 { name: 'ID', value: member.user.id, inline: true },
 { name: 'Account Created', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
 ).setTimestamp()] }).catch(err => pushLog('error', 'DC', `guildMemberAdd: ${err.message}`));
 });

 client.on('guildMemberRemove', async (member) => {
 if (member.guild.id !== GUILD_ID) return;
 const config = getConfig(GUILD_ID); if (!config.joinLeaveChannelId) return;
 const ch = client.channels.cache.get(config.joinLeaveChannelId); if (!ch) return;
 await ch.send({ embeds: [new EmbedBuilder().setTitle('Member Left').setColor(0xe74c3c)
 .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
 .addFields(
 { name: 'User', value: member.user.tag, inline: true },
 { name: 'ID', value: member.user.id, inline: true },
 { name: 'Joined', value: member.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Unknown', inline: true },
 ).setTimestamp()] }).catch(err => pushLog('error', 'DC', `guildMemberRemove: ${err.message}`));
 });
}

// ─── Slash command handler ────────────────────────────────────────────────────
client.on('interactionCreate', async (interaction) => {
  // Button handlers
  if (interaction.isButton()) {
    if (interaction.customId.startsWith('event_')) {
      try {
        const eventCmd = require('./commands/minecraft/event');
        await eventCmd.handleButton(interaction);
      } catch (err) { pushLog('error', 'EVENT', err.message); }
      return;
    }
    if (interaction.customId.startsWith('report_')) {
      try {
        const reportCmd = require('./commands/moderation/report');
        await reportCmd.handleButton(interaction);
      } catch (err) { pushLog('error', 'REPORT', err.message); }
      return;
    }
    return; // ignore other buttons (polls/votes handle their own collectors)
  }

  if (!interaction.isChatInputCommand()) return;
 const command = client.commands.get(interaction.commandName);
 if (!command) return;
 try { await command.execute(interaction); }
 catch (err) {
 // 40060 = Interaction has already been acknowledged — not a real crash, skip logging
 if (err.code === 40060 || err.message?.includes('already been acknowledged')) {
 pushLog('warn', 'CMD', `/${interaction.commandName}: interaction already acknowledged (Discord timeout — safe to ignore)`);
 return;
 }
 const msg = `Error in /${interaction.commandName}: ${err.message}`;
 pushLog('error', 'CMD', msg); logErrorToDiscord('CMD', msg, err.stack);
 const reply = { content: 'Something went wrong.', ephemeral: true };
 try {
 if (interaction.replied || interaction.deferred) await interaction.followUp(reply);
 else await interaction.reply(reply);
 } catch (_) {}
 }
});


// ─── Coin earning + coin-based level up ───────────────────────────────────────
const { tryEarnFromChat } = require('./utils/coins');
const { checkLevelUp } = require('./utils/discord_levels');

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;
  if (message.content.startsWith('?')) return;

  const username = message.member?.displayName ?? message.author.username;

  // Earn coins from chatting (1-5 coins, 1 min cooldown)
  tryEarnFromChat(message.guild.id, message.author.id, username);

  // Check if coin total pushed them to a new level
  const levelUp = checkLevelUp(message.guild.id, message.author.id);
  if (!levelUp) return;

  pushLog('info', 'LEVEL', `${username} leveled up to ${levelUp.newLevel}`);

  const config = getConfig(message.guild.id);
  const channelId = config.levelUpChannelId;
  const ch = channelId ? message.guild.channels.cache.get(channelId) : message.channel;
  if (!ch) return;

  try {
    await ch.send({ embeds: [
      new EmbedBuilder()
        .setTitle('Level Up!')
        .setColor(0x5865f2)
        .setDescription(`${message.member ?? message.author} reached **Level ${levelUp.newLevel}**!`)
        .addFields(
          { name: 'Old Level',    value: `${levelUp.oldLevel}`,                              inline: true },
          { name: 'New Level',    value: `${levelUp.newLevel}`,                              inline: true },
          { name: 'Total Earned', value: `${levelUp.totalEarned.toLocaleString()} coins`,    inline: true },
          { name: 'Next Level',   value: `${levelUp.nextThreshold.toLocaleString()} earned`, inline: true },
        )
        .setThumbnail(message.author.displayAvatarURL())
        .setTimestamp(),
    ]});
  } catch (err) {
    pushLog('error', 'LEVEL', `Failed to send level up message: ${err.message}`);
  }
});

// ─── AI toggle state ──────────────────────────────────────────────────────────
const aiState = { enabled: true };

// ─── AI mention / reply handler ───────────────────────────────────────────────
client.on('messageCreate', async (message) => {
 if (message.author.bot) return;

 const isMentioned = message.mentions.has(client.user);

 // Only fetch the referenced message if not already mentioned — prevents a race
 // condition where both checks resolve true and the handler effectively fires twice
 const isReplyToBot = !isMentioned && message.reference?.messageId
   ? await message.channel.messages.fetch(message.reference.messageId)
       .then(ref => ref.author.id === client.user.id)
       .catch(() => false)
   : false;

 if (!isMentioned && !isReplyToBot) return;

 if (!aiState.enabled) {
 return message.reply(' AI responses are currently disabled. Use `/ai-toggle` to re-enable.');
 }

  const userText = message.content.replace(/<@!?\d+>/g, '').trim();
  if (!userText) return message.reply('Hey! Ask me anything.');

  const { fetchChannelContext, askClaude, buildReplyChain, misinfoButton, messageType, searchChannelHistory, addToMemory, buildMemoryContext } = require('./utils/ai');
  const { findMatch, markUsed } = require('./utils/knowledgeBase');
  const guild = message.guild;
  const callerName = message.member?.displayName ?? message.author.username;

  pushLog('info', 'AI', `Query from ${callerName}: ${userText.slice(0, 80)}`);

  try {
    // ── Check knowledge base first ────────────────────────────────────────
    const kbMatch = findMatch(userText);
    if (kbMatch && !kbMatch.onCooldown) {
      markUsed(kbMatch.entry.id);
      pushLog('info', 'AI', `KB hit: "${kbMatch.entry.question}"`);
      const btn = misinfoButton(BASE_URL, userText);
      await message.reply({ content: kbMatch.entry.correctAnswer, components: [btn] });
      return;
    }

    // ── Classify message type ─────────────────────────────────────────────
    const msgType = messageType(userText);

    if (msgType === 'casual') {
      // Zero fetching — reply instantly with no context overhead
      await message.channel.sendTyping().catch(() => {});
      const memCtx = buildMemoryContext(guild?.id, message.author.id);
      const reply = await askClaude(userText, memCtx ? `--- Your recent chat ---\n${memCtx}` : '', '', guild, callerName);
      addToMemory(guild?.id, message.author.id, 'user', userText);
      addToMemory(guild?.id, message.author.id, 'assistant', reply);
      const btn = misinfoButton(BASE_URL, userText);
      await message.reply({ content: reply.slice(0, 1900), components: [btn] });
      pushLog('info', 'AI', `Casual reply sent to ${callerName}`);

    } else if (msgType === 'normal') {
      // Light context only — no deep channel search
      await message.channel.sendTyping().catch(() => {});
      const [{ contextText }, replyChain] = await Promise.all([
        fetchChannelContext(guild, message.channel, 15),
        buildReplyChain(message),
      ]);
      const memCtx = buildMemoryContext(guild?.id, message.author.id);
      const fullCtxWithMem = [memCtx ? `--- Your recent chat ---\n${memCtx}` : '', contextText].filter(Boolean).join('\n\n');
      const reply = await askClaude(userText, fullCtxWithMem, replyChain, guild, callerName);
      addToMemory(guild?.id, message.author.id, 'user', userText);
      addToMemory(guild?.id, message.author.id, 'assistant', reply);
      const btn = misinfoButton(BASE_URL, userText);
      await message.reply({ content: reply.slice(0, 1900), components: [btn] });
      pushLog('info', 'AI', `Normal reply sent to ${callerName}`);

    } else {
      // Needs searching — send "one sec" first, then search in background
      await message.channel.sendTyping().catch(() => {});

      // Phase 1: instant acknowledgement with estimated wait time
      const searchStart = Date.now();
      const channelCount = guild.channels.cache.filter(c => c.isTextBased() && c.viewable && !c.isThread()).size;
      const estSeconds = Math.max(5, Math.round(channelCount * 2.5));

      const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
      const waitBtn = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('wait_time')
          .setLabel(`Estimated wait: ~${estSeconds}s`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true)
      );
      await message.reply({ content: 'One sec, let me find that for you...', components: [waitBtn] });

      // Phase 2: search everything in parallel
      pushLog('info', 'AI', `Searching for: ${userText.slice(0, 60)}`);
      const [{ contextText }, replyChain, discordResults] = await Promise.all([
        fetchChannelContext(guild, message.channel, 30),
        buildReplyChain(message),
        searchChannelHistory(guild, userText),
      ]);

      const fullContext = [
        contextText,
        discordResults ? `\n--- Relevant Discord messages ---\n${discordResults}` : '',
      ].filter(Boolean).join('\n');

      const reply = await askClaude(userText, fullContext, replyChain, guild, callerName);
      const actualSeconds = Math.round((Date.now() - searchStart) / 1000);
      pushLog('info', 'AI', `Search reply sent in ${actualSeconds}s`);

      const btn = misinfoButton(BASE_URL, userText);

      // Reply to the user again with the real answer
      if (reply.length <= 1900) {
        await message.reply({ content: reply, components: [btn] });
      } else {
        const chunks = reply.match(/[\s\S]{1,1900}/g) ?? [reply];
        await message.reply({ content: chunks[0], components: [btn] });
        for (const chunk of chunks.slice(1)) await message.channel.send(chunk);
      }
    }

  } catch (err) {
    pushLog('error', 'AI', `AI error: ${err.message}`);
    await message.reply('Something went wrong. Make sure GROQ_API_KEY is set in your .env.').catch(() => {});
  }
});

// ─── Prefix command handler ───────────────────────────────────────────────────
client.on('messageCreate', async (message) => {
 if (message.author.bot || !message.content.startsWith(PREFIX)) return;
 const args = message.content.slice(PREFIX.length).trim().split(/ +/);
 const commandName = args.shift().toLowerCase();
 const command = client.commands.get(commandName);
 if (!command) return;
 try {
 if (command.executePrefix) await command.executePrefix(message, args);
 else await message.channel.send('This command only supports slash command usage.');
 } catch (err) {
 const msg = `Error in ?${commandName}: ${err.message}`;
 pushLog('error', 'CMD', msg); logErrorToDiscord('CMD', msg, err.stack);
 await message.channel.send('Something went wrong.').catch(() => {});
 }
});

// ─── Latency monitor ──────────────────────────────────────────────────────────
async function startLatencyMonitor() {
 const config = getConfig(GUILD_ID); if (!config.errorLogChannelId) return;
 const ch = client.channels.cache.get(config.errorLogChannelId); if (!ch) return;
 const EDITS_BEFORE_NEW = 11;
 let latencyMsg = null, editCount = 0;

 function buildEmbed() {
 const ws = client.ws.ping;
 return new EmbedBuilder().setTitle('Bot Latency')
 .setColor(ws < 100 ? 0x57f287 : ws < 200 ? 0xfee75c : 0xed4245)
 .addFields({ name: 'WebSocket', value: `${ws}ms`, inline: true }, { name: 'Status', value: ws < 100 ? 'Good' : ws < 200 ? 'OK' : 'High', inline: true })
 .setFooter({ text: 'Updates every 10s' }).setTimestamp();
 }

 async function sendNew() {
 try { latencyMsg = await ch.send({ embeds: [buildEmbed()] }); editCount = 0; }
 catch { latencyMsg = null; }
 }

 await sendNew();
 setInterval(async () => {
 editCount++;
 if (editCount >= EDITS_BEFORE_NEW) {
 if (latencyMsg) { try { await latencyMsg.delete(); } catch (_) {} }
 await sendNew();
 } else {
 if (!latencyMsg) return;
 try { await latencyMsg.edit({ embeds: [buildEmbed()] }); } catch { await sendNew(); }
 }
 }, 10_000);
}

// ─── Crash guards ─────────────────────────────────────────────────────────────
process.on('uncaughtException', (err) => { const m = `Uncaught exception: ${err.message}`; pushLog('error', 'GUARD', m); logErrorToDiscord('GUARD', m, err.stack); });
process.on('unhandledRejection', (r) => { const m = `Unhandled rejection: ${r?.message ?? r}`; pushLog('error', 'GUARD', m); logErrorToDiscord('GUARD', m, r?.stack); });
process.stdout.on('error', (err) => { if (err.code === 'EPIPE') process.exit(0); });
process.stderr.on('error', (err) => { if (err.code === 'EPIPE') process.exit(0); });

// ─── Boot ──────────────────────────────────────────────────────────────────────
client.once('clientReady', () => {
 pushLog('info', 'DC', `Logged in as ${client.user.tag}`);
 registerMemberLogger();

 // FIX #1/#2: Read state file — no monkey-patching needed, controller handles writes itself
 let shouldAutoStart = false;
 try {
 const saved = JSON.parse(fs.readFileSync(MC_STATE_FILE, 'utf8'));
 shouldAutoStart = saved.running === true;
 } catch (_) {}

 if (shouldAutoStart) {
 pushLog('info', 'MC', 'Resuming MC bot (was running before shutdown)…');
 mcBotController.start();
 } else {
 pushLog('info', 'MC', 'MC bot idle. Type "start" in shell or use /start_mcbot.');
 }

 pushLog('info', 'HTTP', 'Dashboard running — no auth required.');
 setTimeout(startLatencyMonitor, 3_000);

 // Reschedule any saved events that haven't fired yet
 try {
   const eventCmd = require('./commands/minecraft/event');
   eventCmd.rescheduleAll(client);
   pushLog('info', 'EVENT', 'Events rescheduled.');
 } catch (_) {}

 // Auto-post minimap to status channel every 5 minutes when bot is connected
 const MINIMAP_INTERVAL = 5 * 60 * 1000;
 setInterval(async () => {
   try {
     const config = getConfig(GUILD_ID);
     const channelId = config.errorLogChannelId;
     if (!channelId) return;
     const ch = client.channels.cache.get(channelId);
     if (!ch) return;
     if (!mcBotController.isRunning()) return;
     const bot = mcBotController.getBot();
     if (!bot?.entity) return;

     const { generateMinimap } = require('./utils/minimap');
     const buf = await generateMinimap(bot);
     const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
     const pos = bot.entity.position;
     const players = Object.values(bot.players ?? {}).filter(p => p.username !== bot.username);

     await ch.send({
       files: [new AttachmentBuilder(buf, { name: 'minimap.png' })],
       embeds: [
         new EmbedBuilder()
           .setTitle('Bot Status')
           .setColor(0x57f287)
           .setImage('attachment://minimap.png')
           .addFields(
             { name: 'Position', value: `X:${Math.floor(pos.x)} Y:${Math.floor(pos.y)} Z:${Math.floor(pos.z)}`, inline: true },
             { name: 'Players Online', value: `${players.length}`, inline: true },
             { name: 'Ping', value: `${bot.player?.ping ?? 'n/a'}ms`, inline: true },
             ...(players.length ? [{ name: 'Who\'s On', value: players.map(p => p.username).join(', ') }] : []),
           )
           .setFooter({ text: 'Auto-updates every 5 minutes' })
           .setTimestamp(),
       ],
     });
   } catch (err) {
     if (!err.message?.includes('canvas')) {
       pushLog('error', 'MINIMAP', `Auto-post failed: ${err.message}`);
     }
   }
 }, MINIMAP_INTERVAL);
});

module.exports = { mcBotController, player, aiState };

// FIX #8: login() is now in a try/catch so a startup failure is clearly reported
(async () => {
 try {
 await registerCommands();
 await client.login(TOKEN);
 } catch (err) {
 pushLog('error', 'BOOT', `Fatal startup error: ${err.message}`);
 process.exit(1);
 }
})();