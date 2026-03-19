const fs = require('fs');
const path = require('path');

const STATS_FILE = path.join(__dirname, '../data/stats.json');
const SESSION_FILE = path.join(__dirname, '../data/sessions.json');

function loadStats() {
 if (!fs.existsSync(STATS_FILE)) fs.writeFileSync(STATS_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(STATS_FILE, 'utf8')); } catch { return {}; }
}

function saveStats(data) {
 fs.writeFileSync(STATS_FILE, JSON.stringify(data, null, 2));
}

function loadSessions() {
 if (!fs.existsSync(SESSION_FILE)) fs.writeFileSync(SESSION_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8')); } catch { return {}; }
}

function saveSessions(data) {
 fs.writeFileSync(SESSION_FILE, JSON.stringify(data, null, 2));
}

function ensureUser(stats, guildId, mcUsername) {
 if (!stats[guildId]) stats[guildId] = {};
 if (!stats[guildId][mcUsername]) {
 stats[guildId][mcUsername] = { kills: 0, deaths: 0, sessionHistory: [] };
 }
 return stats[guildId][mcUsername];
}

function recordKill(guildId, killerUsername) {
 const stats = loadStats();
 const user = ensureUser(stats, guildId, killerUsername);
 user.kills += 1;
 saveStats(stats);
}

function recordDeath(guildId, victimUsername) {
 const stats = loadStats();
 const user = ensureUser(stats, guildId, victimUsername);
 user.deaths += 1;
 saveStats(stats);
}

function sessionStart(guildId, mcUsername) {
 const sessions = loadSessions();
 if (!sessions[guildId]) sessions[guildId] = {};
 sessions[guildId][mcUsername] = Date.now();
 saveSessions(sessions);
}

function sessionEnd(guildId, mcUsername) {
 const sessions = loadSessions();
 const start = sessions[guildId]?.[mcUsername];
 if (!start) return null;

 const durationMs = Date.now() - start;
 delete sessions[guildId][mcUsername];
 saveSessions(sessions);

 // Save to history
 const stats = loadStats();
 const user = ensureUser(stats, guildId, mcUsername);
 if (!user.sessionHistory) user.sessionHistory = [];
 user.sessionHistory.push({ start, end: Date.now(), durationMs });
 if (user.sessionHistory.length > 20) user.sessionHistory.shift(); // keep last 20
 saveStats(stats);

 return durationMs;
}

function getStats(guildId, mcUsername) {
 const stats = loadStats();
 return stats[guildId]?.[mcUsername] ?? { kills: 0, deaths: 0, sessionHistory: [] };
}

function formatDuration(ms) {
 const totalSec = Math.floor(ms / 1000);
 const h = Math.floor(totalSec / 3600);
 const m = Math.floor((totalSec % 3600) / 60);
 const s = totalSec % 60;
 if (h > 0) return `${h}h ${m}m ${s}s`;
 if (m > 0) return `${m}m ${s}s`;
 return `${s}s`;
}

function getTotalPlaytime(guildId, mcUsername) {
 const stats = getStats(guildId, mcUsername);
 const total = (stats.sessionHistory || []).reduce((sum, s) => sum + s.durationMs, 0);
 return formatDuration(total);
}

function getLastSession(guildId, mcUsername) {
 const stats = getStats(guildId, mcUsername);
 const history = stats.sessionHistory || [];
 if (history.length === 0) return null;
 const last = history[history.length - 1];
 return { duration: formatDuration(last.durationMs), time: new Date(last.end).toISOString() };
}

module.exports = { recordKill, recordDeath, sessionStart, sessionEnd, getStats, getTotalPlaytime, getLastSession, formatDuration };