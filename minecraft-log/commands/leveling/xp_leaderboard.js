'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getLeaderboard } = require('../../utils/discord_levels');

const PAGE_SIZE = 10;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Top members by level (based on coins earned)'),

  async execute(interaction) {
    await interaction.deferReply();
    const board = getLeaderboard(interaction.guildId, 50);

    if (!board.length) {
      return interaction.editReply({ content: 'No data yet — start chatting to earn coins and level up!' });
    }

    let page = 0;
    const totalPages = Math.ceil(board.length / PAGE_SIZE);

    function buildPage(p) {
      const slice  = board.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE);
      const medals = ['1.', '2.', '3.'];
      const rows = slice.map((entry, i) => {
        const rank   = p * PAGE_SIZE + i + 1;
        const prefix = medals[rank - 1] ?? `${rank}.`;
        const member = interaction.guild.members.cache.get(entry.userId);
        const name   = member?.displayName ?? entry.username ?? entry.userId;
        return `${prefix} **${name}** — Level ${entry.level} (${entry.totalEarned.toLocaleString()} coins earned)`;
      }).join('\n');

      return new EmbedBuilder()
        .setTitle('Level Leaderboard')
        .setColor(0x5865f2)
        .setDescription(rows)
        .setFooter({ text: `Page ${p + 1} of ${totalPages} • Level based on total coins earned` })
        .setTimestamp();
    }

    function buildRow(p) {
      return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('lb_prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(p === 0),
        new ButtonBuilder().setCustomId('lb_next').setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(p >= totalPages - 1),
      );
    }

    const msg = await interaction.editReply({
      embeds:     [buildPage(page)],
      components: totalPages > 1 ? [buildRow(page)] : [],
    });

    if (totalPages <= 1) return;

    const collector = msg.createMessageComponentCollector({ filter: i => i.user.id === interaction.user.id, time: 60_000 });
    collector.on('collect', async (btn) => {
      await btn.deferUpdate();
      if (btn.customId === 'lb_prev') page = Math.max(0, page - 1);
      if (btn.customId === 'lb_next') page = Math.min(totalPages - 1, page + 1);
      await msg.edit({ embeds: [buildPage(page)], components: [buildRow(page)] });
    });
    collector.on('end', () => msg.edit({ components: [] }).catch(() => {}));
  },

  async executePrefix(message) {
    const board = getLeaderboard(message.guild.id, 10);
    if (!board.length) return message.reply('No data yet.');
    const rows = board.map((e, i) => {
      const member = message.guild.members.cache.get(e.userId);
      const name = member?.displayName ?? e.username ?? e.userId;
      return `${i + 1}. **${name}** — Level ${e.level} (${e.totalEarned.toLocaleString()} earned)`;
    }).join('\n');
    return message.reply({ embeds: [new EmbedBuilder().setTitle('Level Leaderboard').setColor(0x5865f2).setDescription(rows)] });
  },
};