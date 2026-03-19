'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getWallet, saveWallet, addCoins } = require('../../utils/coins');

const COOLDOWN = 20 * 60 * 60 * 1000; // 20h
const BASE     = 200;
const STREAK_BONUS = 25; // extra per streak day, capped at day 7

function streakCoins(streak) {
  return BASE + Math.min(streak - 1, 6) * STREAK_BONUS;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('daily')
    .setDescription('Claim your daily coins'),

  async execute(interaction) {
    const guildId = interaction.guildId;
    const userId  = interaction.user.id;
    const name    = interaction.member?.displayName ?? interaction.user.username;
    const now     = Date.now();
    const w       = getWallet(guildId, userId);

    if (now - (w.lastDaily || 0) < COOLDOWN) {
      const next = Math.ceil((COOLDOWN - (now - w.lastDaily)) / 60000);
      const h = Math.floor(next / 60), m = next % 60;
      return interaction.reply({ ephemeral: true, embeds: [
        new EmbedBuilder().setColor(0xed4245).setTitle('Already claimed!')
          .setDescription(`Come back in **${h}h ${m}m**.`),
      ]});
    }

    const elapsed = now - (w.lastDaily || 0);
    const newStreak = elapsed < 48 * 60 * 60 * 1000 ? (w.streak || 0) + 1 : 1;
    const earned = streakCoins(newStreak);

    w.lastDaily = now;
    w.streak = newStreak;
    w.coins += earned;
    w.totalEarned = (w.totalEarned || 0) + earned;
    w.username = name;
    saveWallet(guildId, userId, w);

    const streakLine = newStreak > 1 ? `\n**${newStreak} day streak!** +${(newStreak - 1) * STREAK_BONUS} bonus` : '';

    return interaction.reply({ embeds: [
      new EmbedBuilder()
        .setColor(0xf1c40f)
        .setTitle('Daily Coins Claimed!')
        .setDescription(`You received **${earned} coins**!${streakLine}`)
        .addFields(
          { name: 'Streak',    value: `${newStreak} day${newStreak !== 1 ? 's' : ''}`, inline: true },
          { name: 'Balance',   value: `${w.coins.toLocaleString()} coins`,              inline: true },
          { name: 'Max Bonus', value: `Streak 7+ = +150 coins`,                         inline: true },
        )
        .setThumbnail(interaction.user.displayAvatarURL())
        .setTimestamp(),
    ]});
  },

  async executePrefix(message) {
    const guildId = message.guild.id;
    const userId  = message.author.id;
    const name    = message.member?.displayName ?? message.author.username;
    const now     = Date.now();
    const w       = getWallet(guildId, userId);

    if (now - (w.lastDaily || 0) < COOLDOWN) {
      const next = Math.ceil((COOLDOWN - (now - w.lastDaily)) / 60000);
      return message.reply(`Already claimed. Come back in **${Math.floor(next/60)}h ${next%60}m**.`);
    }

    const elapsed = now - (w.lastDaily || 0);
    const newStreak = elapsed < 48 * 60 * 60 * 1000 ? (w.streak || 0) + 1 : 1;
    const earned = streakCoins(newStreak);

    w.lastDaily = now; w.streak = newStreak;
    w.coins += earned; w.totalEarned = (w.totalEarned || 0) + earned;
    w.username = name;
    saveWallet(guildId, userId, w);

    return message.reply(`You claimed **${earned} coins**! Streak: ${newStreak} day${newStreak !== 1 ? 's' : ''}. Balance: ${w.coins.toLocaleString()}`);
  },
};