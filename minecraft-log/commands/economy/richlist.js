'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getLeaderboard } = require('../../utils/coins');

const PAGE_SIZE = 10;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('richlist')
    .setDescription('Top coin holders on the server'),

  async execute(interaction) {
    await interaction.deferReply();
    const guildId = interaction.guildId;
    const board   = getLeaderboard(guildId, 25);

    if (!board.length) {
      return interaction.editReply({ content: 'No coin data yet. Use `/daily` to get started!' });
    }

    let page = 0;
    const totalPages = Math.ceil(board.length / PAGE_SIZE);

    function buildPage(p) {
      const slice = board.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE);
      const medals = ['1.', '2.', '3.'];
      const rows = slice.map((entry, i) => {
        const rank   = p * PAGE_SIZE + i + 1;
        const prefix = medals[rank - 1] ?? `${rank}.`;
        const member = interaction.guild.members.cache.get(entry.userId);
        const name   = member?.displayName ?? entry.username ?? entry.userId;
        return `${prefix} **${name}** — ${entry.coins.toLocaleString()} coins`;
      }).join('\n');

      return new EmbedBuilder()
        .setTitle('Rich List')
        .setColor(0xf1c40f)
        .setDescription(rows)
        .setFooter({ text: `Page ${p + 1} of ${totalPages}` })
        .setTimestamp();
    }

    function buildRow(p) {
      return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('rich_prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(p === 0),
        new ButtonBuilder().setCustomId('rich_next').setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(p >= totalPages - 1),
      );
    }

    const msg = await interaction.editReply({ embeds: [buildPage(page)], components: totalPages > 1 ? [buildRow(page)] : [] });

    if (totalPages <= 1) return;

    const collector = msg.createMessageComponentCollector({ filter: i => i.user.id === interaction.user.id, time: 60_000 });

    collector.on('collect', async (btn) => {
      await btn.deferUpdate();
      if (btn.customId === 'rich_prev') page = Math.max(0, page - 1);
      if (btn.customId === 'rich_next') page = Math.min(totalPages - 1, page + 1);
      await msg.edit({ embeds: [buildPage(page)], components: [buildRow(page)] });
    });

    collector.on('end', () => msg.edit({ components: [] }).catch(() => {}));
  },

  async executePrefix(message) {
    const board = getLeaderboard(message.guild.id, 10);
    if (!board.length) return message.reply('No coin data yet.');
    const medals = ['1.', '2.', '3.'];
    const rows = board.map((e, i) => {
      const member = message.guild.members.cache.get(e.userId);
      const name = member?.displayName ?? e.username ?? e.userId;
      return `${medals[i] ?? `${i+1}.`} **${name}** — ${e.coins.toLocaleString()} coins`;
    }).join('\n');
    return message.reply({ embeds: [new EmbedBuilder().setTitle('Rich List').setColor(0xf1c40f).setDescription(rows)] });
  },
};