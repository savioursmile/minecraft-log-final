'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getWallet, saveWallet } = require('../../utils/coins');

const ROB_COOLDOWN  = 30 * 60 * 1000; // 30 min between rob attempts
const SUCCESS_CHANCE = 0.45;           // 45% success rate
const MAX_STEAL_PCT  = 0.25;           // steal up to 25% of target's coins
const MIN_TARGET     = 50;             // target must have at least 50 coins
const FINE_PCT       = 0.1;            // on fail, pay 10% of your own coins as fine

// Animated frames for the rob attempt
const ROB_FRAMES = [
  '```\n[ . . . ]\nScouting target...\n```',
  '```\n[ > . . ]\nApproaching...\n```',
  '```\n[ > > . ]\nPicking pockets...\n```',
  '```\n[ > > > ]\nMaking the move...\n```',
];

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rob')
    .setDescription('Attempt to steal coins from another user')
    .addUserOption(o => o.setName('user').setDescription('Who to rob').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('user');
    if (target.id === interaction.user.id) {
      return interaction.reply({ ephemeral: true, content: 'You cannot rob yourself.' });
    }
    if (target.bot) {
      return interaction.reply({ ephemeral: true, content: 'You cannot rob a bot.' });
    }

    const guildId   = interaction.guildId;
    const robberId  = interaction.user.id;
    const targetId  = target.id;
    const robberName = interaction.member?.displayName ?? interaction.user.username;
    const targetName = interaction.guild.members.cache.get(targetId)?.displayName ?? target.username;

    const rw = getWallet(guildId, robberId);
    const tw = getWallet(guildId, targetId);
    const now = Date.now();

    // Cooldown check
    if (now - (rw.lastRob || 0) < ROB_COOLDOWN) {
      const mins = Math.ceil((ROB_COOLDOWN - (now - rw.lastRob)) / 60000);
      return interaction.reply({ ephemeral: true, content: `You need to lay low for **${mins} more minutes** before robbing again.` });
    }

    if (tw.coins < MIN_TARGET) {
      return interaction.reply({ ephemeral: true, content: `**${targetName}** doesn't have enough coins to rob (minimum ${MIN_TARGET}).` });
    }

    // Send initial animation
    const msg = await interaction.reply({ fetchReply: true, embeds: [
      new EmbedBuilder().setColor(0x95a5a6).setTitle('Rob Attempt').setDescription(ROB_FRAMES[0]),
    ]});

    for (let i = 1; i < ROB_FRAMES.length; i++) {
      await sleep(700);
      await msg.edit({ embeds: [
        new EmbedBuilder().setColor(0x95a5a6).setTitle('Rob Attempt').setDescription(ROB_FRAMES[i]),
      ]});
    }

    await sleep(800);

    const success = Math.random() < SUCCESS_CHANCE;
    rw.lastRob = now;

    if (success) {
      const stolen = Math.max(1, Math.floor(tw.coins * MAX_STEAL_PCT * Math.random() + tw.coins * 0.05));
      tw.coins -= stolen;
      rw.coins += stolen;
      rw.totalEarned = (rw.totalEarned || 0) + stolen;
      saveWallet(guildId, robberId, rw);
      saveWallet(guildId, targetId, tw);

      await msg.edit({ embeds: [
        new EmbedBuilder()
          .setColor(0x57f287)
          .setTitle('Robbery Successful!')
          .setDescription(`**${robberName}** robbed **${stolen} coins** from **${targetName}**!`)
          .addFields(
            { name: `${robberName}'s Balance`, value: `${rw.coins.toLocaleString()} coins`, inline: true },
            { name: `${targetName}'s Balance`, value: `${tw.coins.toLocaleString()} coins`, inline: true },
          )
          .setTimestamp(),
      ]});
    } else {
      const fine = Math.max(1, Math.floor(rw.coins * FINE_PCT));
      rw.coins = Math.max(0, rw.coins - fine);
      rw.totalSpent = (rw.totalSpent || 0) + fine;
      saveWallet(guildId, robberId, rw);

      await msg.edit({ embeds: [
        new EmbedBuilder()
          .setColor(0xed4245)
          .setTitle('Caught!')
          .setDescription(`**${robberName}** was caught trying to rob **${targetName}** and paid a **${fine} coin** fine!`)
          .addFields(
            { name: `${robberName}'s Balance`, value: `${rw.coins.toLocaleString()} coins`, inline: true },
          )
          .setTimestamp(),
      ]});
    }
  },
};  