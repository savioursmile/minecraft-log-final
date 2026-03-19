const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { resolveDisplayName, resolveDiscordId } = require('../setup/user_assign');
const { getStats, getTotalPlaytime, getLastSession } = require('../../utils/playerStats');
const { getUserLevel } = require('../../utils/levels');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('stats')
 .setDescription('View a player\'s stats')
 .addUserOption(o => o.setName('user').setDescription('Discord user to check').setRequired(false))
 .addStringOption(o => o.setName('minecraft_username').setDescription('Or look up by MC username directly').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply();
 const guildId = interaction.guildId;
 const targetUser = interaction.options.getUser('user');
 const mcArg = interaction.options.getString('minecraft_username');

 let mcUsername = mcArg;
 let discordId = targetUser?.id ?? null;

 // If Discord user given, find their MC username from level data
 if (targetUser && !mcArg) {
 const levelData = getUserLevel(guildId, targetUser.id);
 mcUsername = levelData.mcUsername ?? null;
 }

 if (!mcUsername) {
 return interaction.editReply({ content: 'Could not find a linked Minecraft username. Provide a username directly or make sure the user is linked via `/user_assign add`.' });
 }

 if (!discordId) discordId = resolveDiscordId(guildId, mcUsername);

 const display = resolveDisplayName(guildId, mcUsername);
 const stats = getStats(guildId, mcUsername);
 const levelData = discordId ? getUserLevel(guildId, discordId) : null;
 const totalTime = getTotalPlaytime(guildId, mcUsername);
 const lastSession = getLastSession(guildId, mcUsername);
 const kd = stats.deaths === 0 ? stats.kills.toString() : (stats.kills / stats.deaths).toFixed(2);

 const embed = new EmbedBuilder()
 .setTitle(`Stats — ${display}`)
 .setColor(0x3498db)
 .addFields(
 { name: 'Kills', value: `${stats.kills}`, inline: true },
 { name: 'Deaths', value: `${stats.deaths}`, inline: true },
 { name: 'K/D Ratio', value: kd, inline: true },
 { name: 'Total Playtime', value: totalTime || 'No sessions recorded', inline: true },
 { name: 'Last Session', value: lastSession ? `${lastSession.duration} — <t:${Math.floor(new Date(lastSession.time).getTime() / 1000)}:R>` : 'No sessions recorded', inline: true },
 );

 if (levelData) {
 embed.addFields(
 { name: 'Level', value: `${levelData.level}`, inline: true },
 { name: 'Achievements', value: `${levelData.totalAchievements}`, inline: true },
 );
 }

 embed.addFields({ name: 'Minecraft Username', value: mcUsername, inline: true })
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 const guildId = message.guild.id;
 const target = message.mentions.users.first();
 const mcArg = target ? null : args[0];

 let mcUsername = mcArg ?? null;
 let discordId = target?.id ?? null;

 if (target && !mcArg) {
 const levelData = getUserLevel(guildId, target.id);
 mcUsername = levelData.mcUsername ?? null;
 }

 if (!mcUsername) return message.reply('Could not find a linked Minecraft username.');

 if (!discordId) discordId = resolveDiscordId(guildId, mcUsername);

 const display = resolveDisplayName(guildId, mcUsername);
 const stats = getStats(guildId, mcUsername);
 const levelData = discordId ? getUserLevel(guildId, discordId) : null;
 const totalTime = getTotalPlaytime(guildId, mcUsername);
 const lastSession = getLastSession(guildId, mcUsername);
 const kd = stats.deaths === 0 ? stats.kills.toString() : (stats.kills / stats.deaths).toFixed(2);

 const embed = new EmbedBuilder()
 .setTitle(`Stats — ${display}`)
 .setColor(0x3498db)
 .addFields(
 { name: 'Kills', value: `${stats.kills}`, inline: true },
 { name: 'Deaths', value: `${stats.deaths}`, inline: true },
 { name: 'K/D Ratio', value: kd, inline: true },
 { name: 'Total Playtime', value: totalTime || 'No sessions recorded', inline: true },
 { name: 'Last Session', value: lastSession ? `${lastSession.duration}` : 'No sessions recorded', inline: true },
 );

 if (levelData) {
 embed.addFields(
 { name: 'Level', value: `${levelData.level}`, inline: true },
 { name: 'Achievements', value: `${levelData.totalAchievements}`, inline: true },
 );
 }

 embed.setTimestamp();
 return message.reply({ embeds: [embed] });
 },
};