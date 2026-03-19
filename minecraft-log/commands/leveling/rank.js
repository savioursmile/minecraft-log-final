'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getUserLevel } = require('../../utils/discord_levels');

function getLevelColor(level) {
  const colors = [0x95a5a6, 0x3498db, 0x2ecc71, 0xf1c40f, 0xe67e22, 0xe74c3c, 0x9b59b6];
  return colors[Math.min(level, colors.length - 1)];
}

function progressBar(progress, needed, length = 12) {
  const filled = Math.min(length, Math.round((progress / needed) * length));
  return '[' + '\u2588'.repeat(filled) + '\u2591'.repeat(Math.max(0, length - filled)) + ']';
}

async function buildEmbed(guild, target, guildId) {
  const data = getUserLevel(guildId, target.id);

  // Rank by totalEarned
  const { getLeaderboard } = require('../../utils/discord_levels');
  const board = getLeaderboard(guildId, 999);
  const rank  = board.findIndex(e => e.userId === target.id) + 1;

  const bar = progressBar(data.progress, data.needed);
  const member = guild.members.cache.get(target.id);
  const name   = member?.displayName ?? target.username;

  return new EmbedBuilder()
    .setTitle(`${name}'s Level`)
    .setColor(getLevelColor(data.level))
    .setThumbnail(target.displayAvatarURL())
    .addFields(
      { name: 'Level',        value: `${data.level}`,                          inline: true },
      { name: 'Rank',         value: rank ? `#${rank}` : 'Unranked',           inline: true },
      { name: 'Coins',        value: `${data.coins.toLocaleString()}`,          inline: true },
      { name: 'Total Earned', value: `${data.totalEarned.toLocaleString()}`,    inline: true },
      { name: 'Next Level',   value: `${data.nextThreshold.toLocaleString()} coins earned`, inline: true },
      { name: 'Progress',     value: `\`${bar}\` ${data.progress.toLocaleString()} / ${data.needed.toLocaleString()}` },
    )
    .setFooter({ text: 'Level is based on total coins ever earned' })
    .setTimestamp();
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Check your level and rank')
    .addUserOption(o => o.setName('user').setDescription('User to check').setRequired(false)),

  async execute(interaction) {
    await interaction.deferReply();
    const target = interaction.options.getUser('user') ?? interaction.user;
    return interaction.editReply({ embeds: [await buildEmbed(interaction.guild, target, interaction.guildId)] });
  },

  async executePrefix(message, args) {
    const target = message.mentions.users.first() ?? message.author;
    return message.reply({ embeds: [await buildEmbed(message.guild, target, message.guild.id)] });
  },
};