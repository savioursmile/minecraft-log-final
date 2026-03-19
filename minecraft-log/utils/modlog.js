const fs = require('fs');
const path = require('path');

const WARN_FILE = path.join(__dirname, '../data/warnings.json');

function load() {
 if (!fs.existsSync(WARN_FILE)) fs.writeFileSync(WARN_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(WARN_FILE, 'utf8')); } catch { return {}; }
}

function save(data) {
 fs.writeFileSync(WARN_FILE, JSON.stringify(data, null, 2));
}

function addModAction(guildId, targetId, action, moderatorId, reason, extra = {}) {
 const data = load();
 if (!data[targetId]) data[targetId] = [];
 data[targetId].push({
 type: action,
 reason,
 moderator: moderatorId,
 ...extra,
 timestamp: new Date().toISOString(),
 });
 save(data);
}

function getModHistory(guildId, targetId) {
 const data = load();
 return data[targetId] ?? [];
}

module.exports = { addModAction, getModHistory };