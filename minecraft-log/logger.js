const { EmbedBuilder } = require('discord.js');
const mineflayer = require('mineflayer');
const { getConfig } = require('./commands/setup');
const { resolveDisplayName } = require('./commands/user_assign');

// ─── Known Minecraft mob/entity names ────────────────────────────────────────
const ENTITY_NAMES = new Set([
 'Zombie', 'Skeleton', 'Creeper', 'Spider', 'Cave Spider', 'Enderman',
 'Witch', 'Blaze', 'Ghast', 'Wither Skeleton', 'Wither', 'Ender Dragon',
 'Elder Guardian', 'Guardian', 'Shulker', 'Vindicator', 'Evoker',
 'Ravager', 'Pillager', 'Vex', 'Phantom', 'Drowned', 'Husk', 'Stray',
 'Silverfish', 'Endermite', 'Slime', 'Magma Cube', 'Piglin', 'Hoglin',
 'Zoglin', 'Piglin Brute', 'Zombified Piglin', 'Wolf', 'Bee', 'Panda',
 'Polar Bear', 'Llama', 'Trader Llama', 'Iron Golem', 'Snow Golem',
 'Bogged', 'Breeze',
]);

function classifyName(name) {
 // Multi-word entity names (e.g. "Cave Spider", "Wither Skeleton")
 const titleCase = name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
 if (ENTITY_NAMES.has(titleCase)) return 'Entity';

 // Single-word entity check
 const capitalised = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
 if (ENTITY_NAMES.has(capitalised)) return 'Entity';

 // Minecraft usernames: letters, digits, underscores, 3-16 chars
 if (/^[A-Za-z0-9_]{3,16}$/.test(name)) return 'Player';

 return 'Unknown';
}

// ─── Kill message patterns ────────────────────────────────────────────────────
const KILL_PATTERNS = [
 { regex: /^(.+?) was slain by (.+)$/, victim: 1, killer: 2, method: 'Slain' },
 { regex: /^(.+?) was shot by (.+)$/, victim: 1, killer: 2, method: 'Shot' },
 { regex: /^(.+?) was killed by (.+)$/, victim: 1, killer: 2, method: 'Killed' },
 { regex: /^(.+?) was blown up by (.+)$/, victim: 1, killer: 2, method: 'Blown up' },
 { regex: /^(.+?) was fireballed by (.+)$/, victim: 1, killer: 2, method: 'Fireballed' },
 { regex: /^(.+?) was impaled by (.+)$/, victim: 1, killer: 2, method: 'Impaled' },
 { regex: /^(.+?) got finished off by (.+)$/, victim: 1, killer: 2, method: 'Finished off' },
 { regex: /^(.+?) was pummeled by (.+)$/, victim: 1, killer: 2, method: 'Pummeled' },
 { regex: /^(.+?) was stabbed by (.+)$/, victim: 1, killer: 2, method: 'Stabbed' },
 { regex: /^(.+?) was struck by lightning whilst fighting (.+)$/, victim: 1, killer: 2, method: 'Lightning' },
 { regex: /^(.+?) was burnt to a crisp whilst fighting (.+)$/, victim: 1, killer: 2, method: 'Burnt' },
 // Entity kills player (e.g. "Steve was killed by Zombie")
 { regex: /^(.+?) was roasted in dragon breath by (.+)$/, victim: 1, killer: 2, method: 'Dragon Breath' },
];

function parseKill(msg) {
 for (const pattern of KILL_PATTERNS) {
 const match = msg.match(pattern.regex);
 if (match) {
 const victim = match[pattern.victim].trim();
 const killer = match[pattern.killer].trim()
 // Strip " using [Weapon Name]" suffix if present
 .replace(/ using .+$/, '');

 return {
 victim,
 killer,
 victimType: classifyName(victim),
 killerType: classifyName(killer),
 method: pattern.method,
 };
 }
 }
 return null;
}

// ─── Send kill log embed ──────────────────────────────────────────────────────
async function sendKillLog(discordClient, guildId, killInfo) {
 const config = getConfig(guildId);
 if (!config.killLogChannelId) return;

 const channel = discordClient.channels.cache.get(config.killLogChannelId);
 if (!channel) return;

 // Colour based on who killed who
 // Player kills Player = red, Player kills Entity = orange, Entity kills Player = purple
 let color = 0xe74c3c;
 if (killInfo.killerType === 'Player' && killInfo.victimType === 'Entity') color = 0xe67e22;
 if (killInfo.killerType === 'Entity' && killInfo.victimType === 'Player') color = 0x9b59b6;

 const killerDisplay = killInfo.killerType === 'Player'
 ? resolveDisplayName(guildId, killInfo.killer)
 : killInfo.killer;

 const victimDisplay = killInfo.victimType === 'Player'
 ? resolveDisplayName(guildId, killInfo.victim)
 : killInfo.victim;

 const killerLabel = killInfo.killerType !== 'Unknown'
 ? `${killerDisplay} (${killInfo.killerType})`
 : killerDisplay;

 const victimLabel = killInfo.victimType !== 'Unknown'
 ? `${victimDisplay} (${killInfo.victimType})`
 : victimDisplay;

 const embed = new EmbedBuilder()
 .setTitle('Kill Log')
 .setColor(color)
 .addFields(
 { name: 'Killer', value: killerLabel, inline: true },
 { name: 'Victim', value: victimLabel, inline: true },
 { name: 'Method', value: killInfo.method, inline: true }
 )
 .setTimestamp();

 await channel.send({ embeds: [embed] }).catch(console.error);
}

// ─── Register Discord join/leave events ──────────────────────────────────────
function registerJoinLeaveLogger(discordClient, guildId) {
 discordClient.on('guildMemberAdd', async (member) => {
 if (member.guild.id !== guildId) return;

 const config = getConfig(guildId);
 if (!config.joinLeaveChannelId) return;

 const channel = discordClient.channels.cache.get(config.joinLeaveChannelId);
 if (!channel) return;

 const embed = new EmbedBuilder()
 .setTitle('Member Joined')
 .setColor(0x2ecc71)
 .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
 .addFields(
 { name: 'User', value: `${member.user.tag}`, inline: true },
 { name: 'ID', value: member.user.id, inline: true },
 {
 name: 'Account Created',
 value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`,
 inline: true,
 }
 )
 .setTimestamp();

 await channel.send({ embeds: [embed] }).catch(console.error);
 });

 discordClient.on('guildMemberRemove', async (member) => {
 if (member.guild.id !== guildId) return;

 const config = getConfig(guildId);
 if (!config.joinLeaveChannelId) return;

 const channel = discordClient.channels.cache.get(config.joinLeaveChannelId);
 if (!channel) return;

 const embed = new EmbedBuilder()
 .setTitle('Member Left')
 .setColor(0xe74c3c)
 .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
 .addFields(
 { name: 'User', value: `${member.user.tag}`, inline: true },
 { name: 'ID', value: member.user.id, inline: true },
 {
 name: 'Joined',
 value: member.joinedTimestamp
 ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`
 : 'Unknown',
 inline: true,
 }
 )
 .setTimestamp();

 await channel.send({ embeds: [embed] }).catch(console.error);
 });
}

// ─── Minecraft join/leave patterns ───────────────────────────────────────────
const MC_JOIN_PATTERN = /^(\S+) joined the game$/;
const MC_LEAVE_PATTERN = /^(\S+) left the game$/;

// Achievements: "PlayerName has made the advancement [Advancement Name]"
// or "PlayerName has completed the challenge [Name]" / "has reached the goal [Name]"
const MC_ADVANCEMENT_PATTERN = /^(\S+) has (?:made the advancement|completed the challenge|reached the goal) \[(.+)\]$/;

// Chat: "<PlayerName> message content"
const MC_CHAT_PATTERN = /^<(\S+)> (.+)$/;

async function sendMcJoinLeaveLog(discordClient, guildId, mcUsername, type) {
 const config = getConfig(guildId);
 if (!config.joinLeaveChannelId) return;

 const channel = discordClient.channels.cache.get(config.joinLeaveChannelId);
 if (!channel) return;

 const displayName = resolveDisplayName(guildId, mcUsername);
 const isJoin = type === 'join';

 const embed = new EmbedBuilder()
 .setTitle(isJoin ? 'Player Joined' : 'Player Left')
 .setColor(isJoin ? 0x2ecc71 : 0xe74c3c)
 .addFields(
 { name: 'Minecraft Username', value: mcUsername, inline: true },
 { name: 'Display Name', value: displayName, inline: true }
 )
 .setTimestamp();

 await channel.send({ embeds: [embed] }).catch(console.error);
}

// ─── Send achievement log embed ──────────────────────────────────────────────
async function sendAdvancementLog(discordClient, guildId, mcUsername, advancement) {
 const config = getConfig(guildId);
 if (!config.advancementLogChannelId) return;

 const channel = discordClient.channels.cache.get(config.advancementLogChannelId);
 if (!channel) return;

 const displayName = resolveDisplayName(guildId, mcUsername);

 const embed = new EmbedBuilder()
 .setTitle('Advancement Unlocked')
 .setColor(0xf1c40f)
 .addFields(
 { name: 'Player', value: displayName, inline: true },
 { name: 'Advancement', value: advancement, inline: true }
 )
 .setTimestamp();

 await channel.send({ embeds: [embed] }).catch(console.error);
}

// ─── Send chat log embed ──────────────────────────────────────────────────────
async function sendChatLog(discordClient, guildId, mcUsername, message) {
 const config = getConfig(guildId);
 if (!config.chatLogChannelId) return;

 const channel = discordClient.channels.cache.get(config.chatLogChannelId);
 if (!channel) return;

 const displayName = resolveDisplayName(guildId, mcUsername);

 const embed = new EmbedBuilder()
 .setTitle('Chat')
 .setColor(0x95a5a6)
 .addFields(
 { name: 'Player', value: displayName, inline: true },
 { name: 'Message', value: message, inline: false }
 )
 .setTimestamp();

 await channel.send({ embeds: [embed] }).catch(console.error);
}

// ─── Start Minecraft bot & wire kill logger ───────────────────────────────────
function startMinecraftBot(discordClient, guildId, mcConfig) {
 let offlineAlertInterval = null;

 // ── Send embed to both log channels ──────────────────────────────────────
 async function notifyChannels(title, description, color) {
 const config = getConfig(guildId);
 const { EmbedBuilder } = require('discord.js');
 const embed = new EmbedBuilder()
 .setTitle(title)
 .setDescription(description)
 .setColor(color)
 .setTimestamp();
 const channelIds = [
 config.killLogChannelId,
 config.joinLeaveChannelId,
 config.chatLogChannelId,
 config.advancementLogChannelId,
 ].filter(Boolean).filter((id, idx, arr) => arr.indexOf(id) === idx); // dedupe
 for (const id of channelIds) {
 const ch = discordClient.channels.cache.get(id);
 if (ch) await ch.send({ embeds: [embed] }).catch(console.error);
 }
 }

 // ── Offline alert: fires immediately then every 10 mins ──────────────────
 function startOfflineAlert() {
 if (offlineAlertInterval) return;
 notifyChannels('Server Offline', 'Server offline: Please resume to log.', 0xed4245);
 offlineAlertInterval = setInterval(() => {
 notifyChannels('Server Offline', 'Server offline: Please resume to log.', 0xed4245);
 }, 10 * 60 * 1000);
 }

 function stopOfflineAlert() {
 if (offlineAlertInterval) {
 clearInterval(offlineAlertInterval);
 offlineAlertInterval = null;
 }
 }

 // Track if bot is already trying to reconnect to avoid stacking timeouts
 let reconnectTimeout = null;

 function scheduleReconnect(delay = 10_000) {
 if (reconnectTimeout) return;
 reconnectTimeout = setTimeout(() => {
 reconnectTimeout = null;
 createBot();
 }, delay);
 }

 function createBot() {
 let bot;

 // ── Wrap creation in try/catch so a bad host won't crash the process ──
 try {
 bot = mineflayer.createBot({
 host: mcConfig.host,
 port: mcConfig.port || 25565,
 username: mcConfig.username || 'safwan__muaz',
 version: mcConfig.version || '1.20.1',
 auth: mcConfig.auth || 'microsoft',
 hideErrors: false,
 });
 } catch (err) {
 console.error('Failed to create Minecraft bot:', err.message);
 startOfflineAlert();
 scheduleReconnect(15_000);
 return;
 }

 bot.on('login', () => {
 console.log('Minecraft bot connected.');

 // If we were in offline state, announce server is back
 if (offlineAlertInterval) {
 stopOfflineAlert();
 notifyChannels('Server Online', 'Server is back online. Logging resumed.', 0x57f287);
 }

 // ── AFK prevention: random direction every 60s for 10s ─────────────
 const DIRECTIONS = [
 { key: 'forward', label: 'W' },
 { key: 'back', label: 'S' },
 { key: 'left', label: 'A' },
 { key: 'right', label: 'D' },
 ];

 const afkInterval = setInterval(() => {
 if (!bot.entity) return;
 const dir = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
 console.log(`AFK move: holding ${dir.label} for 10 seconds`);
 bot.setControlState(dir.key, true);
 setTimeout(() => {
 bot.setControlState(dir.key, false);
 console.log(`AFK move: released ${dir.label}`);
 }, 10_000);
 }, 60_000);

 bot.once('end', () => clearInterval(afkInterval));
 });

 bot.on('message', (jsonMsg) => {
 const msg = jsonMsg.toString();

 const kill = parseKill(msg);
 if (kill) return sendKillLog(discordClient, guildId, kill);

 const joinMatch = msg.match(MC_JOIN_PATTERN);
 if (joinMatch && joinMatch[1] !== mcConfig.username) {
 return sendMcJoinLeaveLog(discordClient, guildId, joinMatch[1], 'join');
 }

 const leaveMatch = msg.match(MC_LEAVE_PATTERN);
 if (leaveMatch && leaveMatch[1] !== mcConfig.username) {
 return sendMcJoinLeaveLog(discordClient, guildId, leaveMatch[1], 'leave');
 }

 // Advancement
 const advMatch = msg.match(MC_ADVANCEMENT_PATTERN);
 if (advMatch) {
 return sendAdvancementLog(discordClient, guildId, advMatch[1], advMatch[2]);
 }

 // Chat
 const chatMatch = msg.match(MC_CHAT_PATTERN);
 if (chatMatch && chatMatch[1] !== mcConfig.username) {
 return sendChatLog(discordClient, guildId, chatMatch[1], chatMatch[2]);
 }
 });

 // ── Swallow errors so they never bubble up and crash the process ──────
 bot.on('error', (err) => {
 const msg = err.message || '';
 // These are expected when the server is simply offline — no need to log loudly
 const silent = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT', 'EPIPE'];
 if (silent.some(code => msg.includes(code))) {
 console.log(`Minecraft server unreachable (${msg.split(' ')[0]}) — will retry`);
 } else {
 console.error('Minecraft bot error:', err.message);
 }
 });

 bot.on('end', () => {
 console.log('Minecraft bot disconnected. Reconnecting in 10s...');
 startOfflineAlert();
 scheduleReconnect(10_000);
 });
 }

 createBot();
}

module.exports = { registerJoinLeaveLogger, startMinecraftBot };