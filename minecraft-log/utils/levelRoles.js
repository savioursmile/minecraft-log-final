const fs = require('fs');
const path = require('path');

const ROLES_FILE = path.join(__dirname, '../data/levelRoles.json');

function loadRoles() {
 if (!fs.existsSync(ROLES_FILE)) fs.writeFileSync(ROLES_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(ROLES_FILE, 'utf8')); } catch { return {}; }
}

function saveRoles(data) {
 fs.writeFileSync(ROLES_FILE, JSON.stringify(data, null, 2));
}

function setLevelRole(guildId, level, roleId) {
 const roles = loadRoles();
 if (!roles[guildId]) roles[guildId] = {};
 roles[guildId][level] = roleId;
 saveRoles(roles);
}

function removeLevelRole(guildId, level) {
 const roles = loadRoles();
 if (roles[guildId]?.[level]) {
 delete roles[guildId][level];
 saveRoles(roles);
 return true;
 }
 return false;
}

function getLevelRoles(guildId) {
 const roles = loadRoles();
 return roles[guildId] ?? {};
}

/**
 * Assign the correct role to a member based on their new level.
 * Removes old level roles and adds the new one.
 */
async function applyLevelRole(guild, discordUserId, newLevel) {
 const roles = getLevelRoles(guild.id);
 const member = await guild.members.fetch(discordUserId).catch(() => null);
 if (!member) return;

 for (const [level, roleId] of Object.entries(roles)) {
 const role = guild.roles.cache.get(roleId);
 if (!role) continue;
 if (parseInt(level) === newLevel) {
 await member.roles.add(role).catch(() => {});
 } else {
 await member.roles.remove(role).catch(() => {});
 }
 }
}

module.exports = { setLevelRole, removeLevelRole, getLevelRoles, applyLevelRole };