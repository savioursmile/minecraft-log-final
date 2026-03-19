'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getWallet } = require('../../utils/coins');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('wallet')
    .setDescription('Check your coin balance')
    .addUserOption(o => o.setName('user').setDescription('Check another user').setRequired(false)),

  async execute(interaction) {
    const target = interaction.options.getUser('user') ?? interaction.user;
    const w = getWallet(interaction.guildId, target.id);
    const member = interaction.guild.members.cache.get(target.id);
    const name = member?.displayName ?? target.username;

    return interaction.reply({ embeds: [
      new EmbedBuilder()
        .setTitle(`${name}'s Wallet`)
        .setColor(0xf1c40f)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: 'Coins',        value: `**${w.coins.toLocaleString()}**`,         inline: true },
          { name: 'Total Earned', value: `${(w.totalEarned||0).toLocaleString()}`,  inline: true },
          { name: 'Total Spent',  value: `${(w.totalSpent||0).toLocaleString()}`,   inline: true },
        )
        .setTimestamp(),
    ]});
  },

  async executePrefix(message, args) {
    const target = message.mentions.users.first() ?? message.author;
    const w = getWallet(message.guild.id, target.id);
    return message.reply({ embeds: [
      new EmbedBuilder()
        .setTitle(`${target.username}'s Wallet`)
        .setColor(0xf1c40f)
        .addFields(
          { name: 'Coins', value: `**${w.coins.toLocaleString()}**`, inline: true },
          { name: 'Total Earned', value: `${(w.totalEarned||0).toLocaleString()}`, inline: true },
        ).setTimestamp(),
    ]});
  },
};