'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getWallet, saveWallet } = require('../../utils/coins');

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// Slot symbols with weights and multipliers
const SYMBOLS = [
  { sym: ':seven:',        weight: 1,  mult: 20  },
  { sym: ':gem:',          weight: 2,  mult: 10  },
  { sym: ':crown:',        weight: 3,  mult: 7   },
  { sym: ':four_leaf_clover:', weight: 5, mult: 4 },
  { sym: ':bell:',         weight: 7,  mult: 3   },
  { sym: ':grapes:',       weight: 10, mult: 2   },
  { sym: ':lemon:',        weight: 12, mult: 1.5 },
  { sym: ':cherry:',       weight: 14, mult: 1.2 },
];

// Build weighted pool
const POOL = [];
for (const s of SYMBOLS) for (let i = 0; i < s.weight; i++) POOL.push(s);

function spin() { return POOL[Math.floor(Math.random() * POOL.length)]; }

// Spinning frame symbols (cycle through all rapidly)
const SPIN_SYMS = SYMBOLS.map(s => s.sym);

function spinFrame(locked = []) {
  const reels = [0,1,2].map(i => locked[i] ? locked[i].sym : SPIN_SYMS[Math.floor(Math.random() * SPIN_SYMS.length)]);
  return buildDisplay(reels[0], reels[1], reels[2]);
}

function buildDisplay(r1, r2, r3, label = 'Spinning...') {
  return `\`\`\`\n+--+--+--+\n| ${r1.padEnd(2)} ${r2.padEnd(2)} ${r3.padEnd(2)} |\n+--+--+--+\n  ${label}\n\`\`\``;
}

// For embed display, use the sym strings directly (Discord renders them inline)
function buildReelLine(r1, r2, r3) {
  return `${r1}  ${r2}  ${r3}`;
}

function calcPayout(bet, reels) {
  const [a, b, c] = reels;
  if (a.sym === b.sym && b.sym === c.sym) {
    return { mult: a.mult, label: `JACKPOT! Triple ${a.sym}` };
  }
  if (a.sym === b.sym || b.sym === c.sym || a.sym === c.sym) {
    const matched = a.sym === b.sym ? a : b;
    return { mult: matched.mult * 0.4, label: `Pair of ${matched.sym}` };
  }
  return { mult: 0, label: 'No match' };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('slots')
    .setDescription('Spin the slot machine')
    .addIntegerOption(o => o.setName('bet').setDescription('Amount to bet').setRequired(true).setMinValue(1)),

  async execute(interaction) {
    const bet     = interaction.options.getInteger('bet');
    const guildId = interaction.guildId;
    const userId  = interaction.user.id;
    const w = getWallet(guildId, userId);

    if (w.coins < bet) {
      return interaction.reply({ ephemeral: true, content: `You only have **${w.coins}** coins.` });
    }

    w.coins -= bet;
    w.totalSpent = (w.totalSpent || 0) + bet;
    saveWallet(guildId, userId, w);

    const reels = [spin(), spin(), spin()];

    function makeEmbed(r1, r2, r3, label, color = 0xf1c40f, done = false) {
      return new EmbedBuilder()
        .setColor(color)
        .setTitle('Slot Machine')
        .setDescription(`${r1}  ${r2}  ${r3}\n\n${label}`)
        .setFooter({ text: done ? `Balance: ${w.coins.toLocaleString()} coins` : `Bet: ${bet} coins` });
    }

    // Initial spinning embed
    const spinSym = ':slot_machine:';
    const msg = await interaction.reply({ fetchReply: true, embeds: [
      makeEmbed(spinSym, spinSym, spinSym, 'Spinning...'),
    ]});

    // Spin all three reels rapidly
    for (let i = 0; i < 8; i++) {
      await sleep(200);
      const s = () => SPIN_SYMS[Math.floor(Math.random() * SPIN_SYMS.length)];
      await msg.edit({ embeds: [makeEmbed(s(), s(), s(), 'Spinning...')] });
    }

    // Lock reel 1
    for (let i = 0; i < 4; i++) {
      await sleep(220);
      const s = () => SPIN_SYMS[Math.floor(Math.random() * SPIN_SYMS.length)];
      await msg.edit({ embeds: [makeEmbed(reels[0].sym, s(), s(), 'Reel 1 locked!')] });
    }

    // Lock reel 2
    for (let i = 0; i < 4; i++) {
      await sleep(240);
      const s = () => SPIN_SYMS[Math.floor(Math.random() * SPIN_SYMS.length)];
      await msg.edit({ embeds: [makeEmbed(reels[0].sym, reels[1].sym, s(), 'Reel 2 locked!')] });
    }

    // Lock reel 3 — final result
    await sleep(300);

    const { mult, label } = calcPayout(bet, reels);
    const payout = Math.floor(bet * mult);

    if (payout > 0) {
      w.coins += payout;
      w.totalEarned = (w.totalEarned || 0) + payout;
      saveWallet(guildId, userId, w);
    }

    const color = payout > bet ? 0x57f287 : payout > 0 ? 0xfee75c : 0xed4245;
    const resultLabel = payout > 0
      ? `${label}\nYou won **${payout} coins**! (${mult}x)`
      : `${label}\nYou lost **${bet} coins**.`;

    await msg.edit({ embeds: [
      new EmbedBuilder()
        .setColor(color)
        .setTitle(payout > bet ? 'Winner!' : payout > 0 ? 'Small win!' : 'No luck!')
        .setDescription(`${reels[0].sym}  ${reels[1].sym}  ${reels[2].sym}\n\n${resultLabel}`)
        .addFields({ name: 'Balance', value: `${w.coins.toLocaleString()} coins`, inline: true })
        .setTimestamp(),
    ]});
  },

  async executePrefix(message, args) {
    const bet = parseInt(args[0]);
    if (isNaN(bet) || bet < 1) return message.reply('Usage: `?slots <amount>`');

    const guildId = message.guild.id;
    const userId  = message.author.id;
    const w = getWallet(guildId, userId);
    if (w.coins < bet) return message.reply(`You only have **${w.coins}** coins.`);

    w.coins -= bet; w.totalSpent = (w.totalSpent||0) + bet;
    saveWallet(guildId, userId, w);

    const reels = [spin(), spin(), spin()];
    const spinSym = ':slot_machine:';
    const msg = await message.reply({ embeds: [
      new EmbedBuilder().setColor(0xf1c40f).setTitle('Slot Machine').setDescription(`${spinSym}  ${spinSym}  ${spinSym}\n\nSpinning...`),
    ]});

    for (let i = 0; i < 6; i++) {
      await sleep(220);
      const s = () => SPIN_SYMS[Math.floor(Math.random() * SPIN_SYMS.length)];
      await msg.edit({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle('Slot Machine').setDescription(`${s()}  ${s()}  ${s()}\n\nSpinning...`)] });
    }
    for (let i = 0; i < 3; i++) {
      await sleep(250);
      const s = () => SPIN_SYMS[Math.floor(Math.random() * SPIN_SYMS.length)];
      await msg.edit({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle('Slot Machine').setDescription(`${reels[0].sym}  ${s()}  ${s()}\n\nReel 1 locked!`)] });
    }
    for (let i = 0; i < 3; i++) {
      await sleep(260);
      const s = () => SPIN_SYMS[Math.floor(Math.random() * SPIN_SYMS.length)];
      await msg.edit({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle('Slot Machine').setDescription(`${reels[0].sym}  ${reels[1].sym}  ${s()}\n\nReel 2 locked!`)] });
    }
    await sleep(350);

    const { mult, label } = calcPayout(bet, reels);
    const payout = Math.floor(bet * mult);
    if (payout > 0) { w.coins += payout; w.totalEarned = (w.totalEarned||0) + payout; saveWallet(guildId, userId, w); }

    const color = payout > bet ? 0x57f287 : payout > 0 ? 0xfee75c : 0xed4245;
    await msg.edit({ embeds: [
      new EmbedBuilder().setColor(color).setTitle(payout > 0 ? 'Result!' : 'No luck!')
        .setDescription(`${reels[0].sym}  ${reels[1].sym}  ${reels[2].sym}\n\n${label}\n${payout > 0 ? `Won **${payout}**!` : `Lost **${bet}**.`}`)
        .addFields({ name: 'Balance', value: `${w.coins.toLocaleString()}`, inline: true }),
    ]});
  },
};