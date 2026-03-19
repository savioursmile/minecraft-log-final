const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getUserLevel } = require('../../utils/levels');
const { getStats, getTotalPlaytime, formatDuration } = require('../../utils/playerStats');
const { resolveDisplayName } = require('../setup/user_assign');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('session')
 .setDescription('View session history for a player')
 .addUserOption(o => o.setName('user').setDescription('Discord user to check').setRequired(false))
 .addStringOption(o => o.setName('minecraft_username').setDescription('Or look up by MC username').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply();
 const guildId = interaction.guildId;
 const targetUser = interaction.options.getUser('user') || interaction.user;
 const mcArg = interaction.options.getString('minecraft_username');

 let mcUsername = mcArg;
 if (!mcUsername) {
 const levelData = getUserLevel(guildId, targetUser.id);
 mcUsername = levelData.mcUsername ?? null;
 }

 if (!mcUsername) return interaction.editReply({ content: 'No linked Minecraft username found. Use `/user_assign add` to link one.' });

 const display = resolveDisplayName(guildId, mcUsername);
 const stats = getStats(guildId, mcUsername);
 const history = (stats.sessionHistory || []).slice(-10).reverse();
 const total = getTotalPlaytime(guildId, mcUsername);

 if (history.length === 0) {
 return interaction.editReply({ content: `No session history found for **${display}**.` });
 }

 const rows = history.map((s, i) => {
 const date = `<t:${Math.floor(s.end / 1000)}:d>`;
 return `**${i + 1}.** ${date} — ${formatDuration(s.durationMs)}`;
 }).join('\n');

 const embed = new EmbedBuilder()
 .setTitle(`Session History — ${display}`)
 .setColor(0x2ecc71)
 .setDescription(rows)
 .addFields({ name: 'Total Playtime', value: total, inline: true })
 .setFooter({ text: 'Showing last 10 sessions' })
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 const guildId = message.guild.id;
 const target = message.mentions.users.first() || message.author;
 const mcArg = args.find(a => !a.startsWith('<'));

 let mcUsername = mcArg ?? null;
 if (!mcUsername) {
 const levelData = getUserLevel(guildId, target.id);
 mcUsername = levelData.mcUsername ?? null;
 }

 if (!mcUsername) return message.reply('No linked Minecraft username found.');

 const display = resolveDisplayName(guildId, mcUsername);
 const stats = getStats(guildId, mcUsername);
 const history = (stats.sessionHistory || []).slice(-10).reverse();
 const total = getTotalPlaytime(guildId, mcUsername);

 if (history.length === 0) return message.reply(`No session history for **${display}**.`);

 const rows = history.map((s, i) => {
 const date = new Date(s.end).toLocaleDateString();
 return `**${i + 1}.** ${date} — ${formatDuration(s.durationMs)}`;
 }).join('\n');

 const embed = new EmbedBuilder()
 .setTitle(`Session History — ${display}`)
 .setColor(0x2ecc71)
 .setDescription(rows)
 .addFields({ name: 'Total Playtime', value: total, inline: true })
 .setFooter({ text: 'Showing last 10 sessions' })
 .setTimestamp();

 return message.reply({ embeds: [embed] });
 },
};