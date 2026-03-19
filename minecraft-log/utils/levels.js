const fs = require('fs');
const path = require('path');

const LEVELS_FILE = path.join(__dirname, '../data/levels.json');

// Level thresholds — total achievements needed to reach each level
// L0=0, L1=1, L2=3, L3=5, L4=10, L5=15, L6+=+8 each
const BASE_THRESHOLDS = [0, 1, 3, 5, 10, 15];

function getThreshold(level) {
 if (level <= 0) return 0;
 if (level < BASE_THRESHOLDS.length) return BASE_THRESHOLDS[level];
 const extra = level - (BASE_THRESHOLDS.length - 1);
 return BASE_THRESHOLDS[BASE_THRESHOLDS.length - 1] + extra * 8;
}

function loadLevels() {
 if (!fs.existsSync(LEVELS_FILE)) fs.writeFileSync(LEVELS_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(LEVELS_FILE, 'utf8')); }
 catch { return {}; }
}

function saveLevels(data) {
 fs.writeFileSync(LEVELS_FILE, JSON.stringify(data, null, 2));
}

function addAchievement(guildId, discordUserId, mcUsername, advancementName) {
 const levels = loadLevels();
 if (!levels[guildId]) levels[guildId] = {};
 if (!levels[guildId][discordUserId]) {
 levels[guildId][discordUserId] = { mcUsername, level: 0, totalAchievements: 0, achievements: [] };
 }

 const user = levels[guildId][discordUserId];
 user.mcUsername = mcUsername;
 user.totalAchievements += 1;
 user.achievements.push({ name: advancementName, time: new Date().toISOString() });

 const oldLevel = user.level;
 while (user.totalAchievements >= getThreshold(user.level + 1)) {
 user.level += 1;
 }

 saveLevels(levels);
 return {
 leveledUp: user.level > oldLevel,
 oldLevel,
 newLevel: user.level,
 totalAchievements: user.totalAchievements,
 nextThreshold: getThreshold(user.level + 1),
 };
}

function getUserLevel(guildId, discordUserId) {
 const levels = loadLevels();
 const user = levels[guildId]?.[discordUserId];
 if (!user) return { level: 0, totalAchievements: 0, nextThreshold: getThreshold(1), mcUsername: null, achievements: [] };
 return { ...user, nextThreshold: getThreshold(user.level + 1) };
}

function getLeaderboard(guildId) {
 const levels = loadLevels();
 const guild = levels[guildId] || {};
 return Object.entries(guild)
 .map(([discordUserId, data]) => ({ discordUserId, ...data }))
 .sort((a, b) => b.level - a.level || b.totalAchievements - a.totalAchievements);
}

module.exports = { addAchievement, getUserLevel, getLeaderboard, getThreshold };