'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');
const { getWallet, saveWallet, loadShop, addToInventory } = require('../../utils/coins');

const ITEMS_PER_PAGE = 5;

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function buildShopPage(items, page, totalPages, w) {
  const start = page * ITEMS_PER_PAGE;
  const pageItems = items.slice(start, start + ITEMS_PER_PAGE);

  const embed = new EmbedBuilder()
    .setTitle('Coin Shop')
    .setColor(0xf1c40f)
    .setDescription(`Your balance: **${w.coins.toLocaleString()} coins**\nPage ${page + 1} of ${totalPages}`)
    .setFooter({ text: 'Use the buttons to navigate, then select an item to buy' });

  for (const item of pageItems) {
    const canAfford = w.coins >= item.price;
    embed.addFields({
      name: `${item.emoji ?? ''} ${item.name} — ${item.price.toLocaleString()} coins ${canAfford ? '' : '(insufficient funds)'}`,
      value: item.description,
    });
  }

  return embed;
}

function buildNavRow(page, totalPages) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('shop_prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
    new ButtonBuilder().setCustomId('shop_next').setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
    new ButtonBuilder().setCustomId('shop_inv').setLabel('My Inventory').setStyle(ButtonStyle.Primary),
  );
}

function buildBuyMenu(items, page) {
  const start = page * ITEMS_PER_PAGE;
  const pageItems = items.slice(start, start + ITEMS_PER_PAGE);
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('shop_buy')
      .setPlaceholder('Select item to buy...')
      .addOptions(pageItems.map(item => ({
        label: item.name,
        description: `${item.price.toLocaleString()} coins — ${item.description.slice(0, 50)}`,
        value: item.id,
      })))
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('shop')
    .setDescription('Browse and buy items with your coins'),

  async execute(interaction) {
    const guildId = interaction.guildId;
    const userId  = interaction.user.id;
    let w = getWallet(guildId, userId);
    const items = loadShop();
    const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE);
    let page = 0;

    const msg = await interaction.reply({ fetchReply: true,
      embeds:     [buildShopPage(items, page, totalPages, w)],
      components: [buildNavRow(page, totalPages), buildBuyMenu(items, page)],
    });

    const collector = msg.createMessageComponentCollector({ filter: i => i.user.id === userId, time: 120_000 });

    collector.on('collect', async (i) => {
      await i.deferUpdate();
      w = getWallet(guildId, userId); // refresh balance

      if (i.customId === 'shop_prev') { page = Math.max(0, page - 1); }
      if (i.customId === 'shop_next') { page = Math.min(totalPages - 1, page + 1); }

      if (i.customId === 'shop_inv') {
        const inv = w.inventory ?? [];
        const embed = new EmbedBuilder()
          .setTitle('Your Inventory')
          .setColor(0x5865f2)
          .setDescription(inv.length
            ? inv.map(it => `- **${it.name}** — ${it.claimed ? 'Claimed' : 'Unclaimed'} (${new Date(it.purchasedAt).toLocaleDateString()})`).join('\n')
            : 'Your inventory is empty.')
          .setFooter({ text: 'Contact an admin to claim in-game items' });
        await msg.edit({ embeds: [embed], components: [buildNavRow(page, totalPages), buildBuyMenu(items, page)] });
        return;
      }

      if (i.customId === 'shop_buy') {
        const itemId = i.values[0];
        const item   = items.find(it => it.id === itemId);
        if (!item) return;

        if (w.coins < item.price) {
          const errEmbed = new EmbedBuilder()
            .setColor(0xed4245)
            .setTitle('Insufficient Funds')
            .setDescription(`You need **${item.price.toLocaleString()}** coins but only have **${w.coins.toLocaleString()}**.`);
          await msg.edit({ embeds: [errEmbed], components: [buildNavRow(page, totalPages), buildBuyMenu(items, page)] });
          setTimeout(async () => {
            await msg.edit({ embeds: [buildShopPage(items, page, totalPages, w)], components: [buildNavRow(page, totalPages), buildBuyMenu(items, page)] });
          }, 2500);
          return;
        }

        // Purchase animation
        const animEmbed = new EmbedBuilder().setColor(0xfee75c).setTitle('Processing purchase...').setDescription('```\n[ . . . ]\n```');
        await msg.edit({ embeds: [animEmbed], components: [] });
        await sleep(400);
        await msg.edit({ embeds: [new EmbedBuilder().setColor(0xfee75c).setTitle('Processing purchase...').setDescription('```\n[ > > . ]\n```')], components: [] });
        await sleep(400);
        await msg.edit({ embeds: [new EmbedBuilder().setColor(0xfee75c).setTitle('Processing purchase...').setDescription('```\n[ > > > ]\n```')], components: [] });
        await sleep(400);

        // Deduct and add to inventory
        w.coins -= item.price;
        w.totalSpent = (w.totalSpent || 0) + item.price;
        saveWallet(guildId, userId, w);
        addToInventory(guildId, userId, item.id, item.name);

        // If it's a role, assign it
        if (item.type === 'role' && item.roleId) {
          try {
            const member = await interaction.guild.members.fetch(userId);
            await member.roles.add(item.roleId);
          } catch { /* role may not exist yet */ }
        }

        const successEmbed = new EmbedBuilder()
          .setColor(0x57f287)
          .setTitle('Purchase Successful!')
          .setDescription(`You bought **${item.name}** for **${item.price.toLocaleString()} coins**!`)
          .addFields(
            { name: 'Item', value: item.description, inline: true },
            { name: 'Remaining Balance', value: `${w.coins.toLocaleString()} coins`, inline: true },
          )
          .setFooter({ text: item.type === 'item' ? 'Contact an admin to receive your in-game item' : 'Role applied automatically' })
          .setTimestamp();

        await msg.edit({ embeds: [successEmbed], components: [buildNavRow(page, totalPages), buildBuyMenu(items, page)] });
        return;
      }

      await msg.edit({
        embeds:     [buildShopPage(items, page, totalPages, w)],
        components: [buildNavRow(page, totalPages), buildBuyMenu(items, page)],
      });
    });

    collector.on('end', async () => {
      await msg.edit({ components: [] }).catch(() => {});
    });
  },
};