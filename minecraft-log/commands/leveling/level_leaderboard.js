const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getLeaderboard } = require('../../utils/levels');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('level_leaderboard')
 .setDescription('View the top players by level'),

 async execute(interaction) {
 await interaction.deferReply();
 const board = getLeaderboard(interaction.guildId).slice(0, 10);

 if (board.length === 0)
 return interaction.editReply({ content: 'No one has earned any achievements yet.' });

 const medals = ['1st', '2nd', '3rd'];
 const rows = board.map((entry, i) => {
 const place = medals[i] ?? `#${i + 1}`;
 return `${place} — <@${entry.discordUserId}> — Level ${entry.level} | ${entry.totalAchievements} achievements`;
 }).join('\n');

 const embed = new EmbedBuilder()
 .setTitle('Level Leaderboard')
 .setColor(0xf1c40f)
 .setDescription(rows)
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message) {
 const board = getLeaderboard(message.guild.id).slice(0, 10);
 if (board.length === 0) return message.reply('No one has earned any achievements yet.');

 const medals = ['1st', '2nd', '3rd'];
 const rows = board.map((entry, i) => {
 const place = medals[i] ?? `#${i + 1}`;
 return `${place} — <@${entry.discordUserId}> — Level ${entry.level} | ${entry.totalAchievements} achievements`;
 }).join('\n');

 const embed = new EmbedBuilder()
 .setTitle('Level Leaderboard')
 .setColor(0xf1c40f)
 .setDescription(rows)
 .setTimestamp();

 return message.reply({ embeds: [embed] });
 },
};