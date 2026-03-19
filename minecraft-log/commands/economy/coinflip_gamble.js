'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getWallet, saveWallet } = require('../../utils/coins');

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// Coin flip animation frames
const FLIP_FRAMES = [
  '```\n  ( H )\n  -----\n  Flipping...\n```',
  '```\n  ( | )\n  -----\n  Flipping...\n```',
  '```\n  ( T )\n  -----\n  Flipping...\n```',
  '```\n  ( | )\n  -----\n  Flipping...\n```',
  '```\n  ( H )\n  -----\n  Flipping...\n```',
  '```\n  ( | )\n  -----\n  Flipping...\n```',
  '```\n  ( T )\n  -----\n  Flipping...\n```',
  '```\n  ( | )\n  -----\n  Almost...\n```',
];

const HEADS_RESULT = '```\n ___________\n|           |\n|  H E A D S |\n|___________|\n```';
const TAILS_RESULT = '```\n ___________\n|           |\n|  T A I L S |\n|___________|\n```';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('coinflip')
    .setDescription('Bet coins on a coinflip')
    .addIntegerOption(o => o.setName('bet').setDescription('Amount to bet').setRequired(true).setMinValue(1))
    .addStringOption(o => o.setName('side').setDescription('heads or tails').setRequired(true)
      .addChoices({ name: 'Heads', value: 'heads' }, { name: 'Tails', value: 'tails' })),

  async execute(interaction) {
    const bet  = interaction.options.getInteger('bet');
    const side = interaction.options.getString('side');
    const guildId = interaction.guildId;
    const userId  = interaction.user.id;
    const name    = interaction.member?.displayName ?? interaction.user.username;
    const w = getWallet(guildId, userId);

    if (w.coins < bet) {
      return interaction.reply({ ephemeral: true, content: `You only have **${w.coins}** coins. Can't bet **${bet}**.` });
    }

    // Deduct bet upfront
    w.coins -= bet;
    w.totalSpent = (w.totalSpent || 0) + bet;
    saveWallet(guildId, userId, w);

    // Start animation
    const msg = await interaction.reply({ fetchReply: true, embeds: [
      new EmbedBuilder()
        .setColor(0xf1c40f)
        .setTitle(`Coinflip — ${bet} coins on ${side}`)
        .setDescription(FLIP_FRAMES[0])
        .setFooter({ text: `Balance: ${w.coins.toLocaleString()} coins (bet held)` }),
    ]});

    for (let i = 1; i < FLIP_FRAMES.length; i++) {
      await sleep(350);
      await msg.edit({ embeds: [
        new EmbedBuilder()
          .setColor(0xf1c40f)
          .setTitle(`Coinflip — ${bet} coins on ${side}`)
          .setDescription(FLIP_FRAMES[i])
          .setFooter({ text: `Balance: ${w.coins.toLocaleString()} coins (bet held)` }),
      ]});
    }

    await sleep(500);

    const result = Math.random() < 0.5 ? 'heads' : 'tails';
    const won = result === side;
    const payout = won ? bet * 2 : 0;

    if (won) {
      w.coins += payout;
      w.totalEarned = (w.totalEarned || 0) + payout;
      saveWallet(guildId, userId, w);
    }

    const resultArt = result === 'heads' ? HEADS_RESULT : TAILS_RESULT;
    const color = won ? 0x57f287 : 0xed4245;
    const outcome = won
      ? `You called **${side}** — it landed **${result}**!\nYou won **${payout} coins**!`
      : `You called **${side}** — it landed **${result}**.\nYou lost **${bet} coins**.`;

    await msg.edit({ embeds: [
      new EmbedBuilder()
        .setColor(color)
        .setTitle(won ? 'You won!' : 'You lost!')
        .setDescription(`${resultArt}\n${outcome}`)
        .addFields({ name: 'Balance', value: `${w.coins.toLocaleString()} coins`, inline: true })
        .setTimestamp(),
    ]});
  },

  async executePrefix(message, args) {
    const bet  = parseInt(args[0]);
    const side = args[1]?.toLowerCase();
    if (isNaN(bet) || bet < 1 || !['heads','tails'].includes(side)) {
      return message.reply('Usage: `?coinflip <amount> <heads/tails>`');
    }

    const guildId = message.guild.id;
    const userId  = message.author.id;
    const w = getWallet(guildId, userId);

    if (w.coins < bet) return message.reply(`You only have **${w.coins}** coins.`);

    w.coins -= bet; w.totalSpent = (w.totalSpent || 0) + bet;
    saveWallet(guildId, userId, w);

    const msg = await message.reply({ embeds: [
      new EmbedBuilder().setColor(0xf1c40f).setTitle('Flipping...').setDescription(FLIP_FRAMES[0]),
    ]});

    for (let i = 1; i < FLIP_FRAMES.length; i++) {
      await sleep(350);
      await msg.edit({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle('Flipping...').setDescription(FLIP_FRAMES[i])] });
    }
    await sleep(500);

    const result = Math.random() < 0.5 ? 'heads' : 'tails';
    const won = result === side;
    if (won) { w.coins += bet * 2; w.totalEarned = (w.totalEarned||0) + bet*2; saveWallet(guildId, userId, w); }

    const resultArt = result === 'heads' ? HEADS_RESULT : TAILS_RESULT;
    await msg.edit({ embeds: [
      new EmbedBuilder()
        .setColor(won ? 0x57f287 : 0xed4245)
        .setTitle(won ? 'You won!' : 'You lost!')
        .setDescription(`${resultArt}\n${won ? `Won **${bet*2} coins**!` : `Lost **${bet} coins**.`}`)
        .addFields({ name: 'Balance', value: `${w.coins.toLocaleString()}`, inline: true }),
    ]});
  },
};