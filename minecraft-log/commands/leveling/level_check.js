const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getUserLevel, getThreshold } = require('../../utils/levels');

function getLevelColor(level) {
 const colors = [0x95a5a6, 0x3498db, 0x2ecc71, 0xf1c40f, 0xe67e22, 0xe74c3c, 0x9b59b6];
 return colors[Math.min(level, colors.length - 1)];
}

function buildProgressBar(totalAchievements, currentLevel, length = 10) {
 const current = getThreshold(currentLevel);
 const next = getThreshold(currentLevel + 1);
 const range = next - current;
 const filled = Math.min(length, Math.round(((totalAchievements - current) / range) * length));
 const bar = '\u2588'.repeat(Math.max(0, filled)) + '\u2591'.repeat(Math.max(0, length - filled));
 return `\`[${bar}]\``;
}

function buildEmbed(target, data) {
 const bar = buildProgressBar(data.totalAchievements, data.level);
 return new EmbedBuilder()
 .setTitle(`Level ${data.level} — ${target.username}`)
 .setColor(getLevelColor(data.level))
 .setThumbnail(target.displayAvatarURL())
 .addFields(
 { name: 'Level', value: `**${data.level}**`, inline: true },
 { name: 'Achievements', value: `**${data.totalAchievements}**`, inline: true },
 { name: 'Next Level At', value: `**${data.nextThreshold}** achievements`, inline: true },
 { name: 'Progress', value: `${bar} ${data.totalAchievements} / ${data.nextThreshold}` },
 )
 .setFooter({ text: data.mcUsername ? `Minecraft: ${data.mcUsername}` : 'No Minecraft account linked' })
 .setTimestamp();
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('level_check')
 .setDescription('Check your level or another user\'s level')
 .addUserOption(o => o.setName('user').setDescription('User to check (defaults to you)').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply();
 const target = interaction.options.getUser('user') || interaction.user;
 const data = getUserLevel(interaction.guildId, target.id);
 return interaction.editReply({ embeds: [buildEmbed(target, data)] });
 },

 async executePrefix(message, args) {
 const target = message.mentions.users.first() || message.author;
 const data = getUserLevel(message.guild.id, target.id);
 return message.reply({ embeds: [buildEmbed(target, data)] });
 },
};