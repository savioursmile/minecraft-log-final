const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { resolveDisplayName, resolveDiscordId } = require('../setup/user_assign');
const { getUserLevel } = require('../../utils/levels');
const { getStats, getTotalPlaytime } = require('../../utils/playerStats');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('whois')
 .setDescription('Look up which Discord user is linked to a Minecraft username')
 .addStringOption(o => o.setName('minecraft_username').setDescription('Minecraft username to look up').setRequired(true)),

 async execute(interaction) {
 await interaction.deferReply();
 const guildId = interaction.guildId;
 const mcUsername = interaction.options.getString('minecraft_username').trim();
 const discordId = resolveDiscordId(guildId, mcUsername);
 const display = resolveDisplayName(guildId, mcUsername);

 const embed = new EmbedBuilder()
 .setTitle(`Whois — ${mcUsername}`)
 .setColor(0x5865f2)
 .addFields(
 { name: 'Minecraft Username', value: mcUsername, inline: true },
 { name: 'Display Name', value: display, inline: true },
 { name: 'Discord User', value: discordId ? `<@${discordId}>` : 'Not linked', inline: true },
 );

 if (discordId) {
 const levelData = getUserLevel(guildId, discordId);
 const stats = getStats(guildId, mcUsername);
 const playtime = getTotalPlaytime(guildId, mcUsername);
 embed.addFields(
 { name: 'Level', value: `${levelData.level}`, inline: true },
 { name: 'Achievements', value: `${levelData.totalAchievements}`, inline: true },
 { name: 'Kills', value: `${stats.kills}`, inline: true },
 { name: 'Deaths', value: `${stats.deaths}`, inline: true },
 { name: 'Total Playtime', value: playtime || 'None recorded', inline: true },
 );
 }

 embed.setTimestamp();
 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 const guildId = message.guild.id;
 const mcUsername = args[0];
 if (!mcUsername) return message.reply('Please provide a Minecraft username. Usage: `?whois <username>`');

 const discordId = resolveDiscordId(guildId, mcUsername);
 const display = resolveDisplayName(guildId, mcUsername);

 const embed = new EmbedBuilder()
 .setTitle(`Whois — ${mcUsername}`)
 .setColor(0x5865f2)
 .addFields(
 { name: 'Minecraft Username', value: mcUsername, inline: true },
 { name: 'Display Name', value: display, inline: true },
 { name: 'Discord User', value: discordId ? `<@${discordId}>` : 'Not linked', inline: true },
 );

 if (discordId) {
 const levelData = getUserLevel(guildId, discordId);
 const stats = getStats(guildId, mcUsername);
 embed.addFields(
 { name: 'Level', value: `${levelData.level}`, inline: true },
 { name: 'Achievements', value: `${levelData.totalAchievements}`, inline: true },
 { name: 'Kills', value: `${stats.kills}`, inline: true },
 { name: 'Deaths', value: `${stats.deaths}`, inline: true },
 );
 }

 embed.setTimestamp();
 return message.reply({ embeds: [embed] });
 },
};