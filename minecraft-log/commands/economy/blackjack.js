'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getWallet, saveWallet } = require('../../utils/coins');

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// Card representations
const SUITS  = [':hearts:', ':diamonds:', ':clubs:', ':spades:'];
const VALUES = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

function newDeck() {
  const deck = [];
  for (const s of SUITS) for (const v of VALUES) deck.push({ v, s, num: v === 'A' ? 11 : ['J','Q','K'].includes(v) ? 10 : parseInt(v) });
  return deck.sort(() => Math.random() - 0.5);
}

function handValue(hand) {
  let total = hand.reduce((s, c) => s + c.num, 0);
  let aces  = hand.filter(c => c.v === 'A').length;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function renderHand(hand, hideSecond = false) {
  return hand.map((c, i) => (hideSecond && i === 1) ? ':blue_square:' : `${c.v}${c.s}`).join('  ');
}

function makeEmbed(title, color, playerHand, dealerHand, hideDealer, bet, balance, footer = '') {
  const pv = handValue(playerHand);
  const dv = hideDealer ? '?' : handValue(dealerHand);
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .addFields(
      { name: `Dealer  (${dv})`, value: renderHand(dealerHand, hideDealer) },
      { name: `You  (${pv})`,    value: renderHand(playerHand) },
    )
    .setFooter({ text: footer || `Bet: ${bet} coins | Balance: ${balance.toLocaleString()}` })
    .setTimestamp();
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('blackjack')
    .setDescription('Play blackjack')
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

    const deck = newDeck();
    const player = [deck.pop(), deck.pop()];
    const dealer = [deck.pop(), deck.pop()];

    // Deal animation — cards appear one by one
    const msg = await interaction.reply({ fetchReply: true, embeds: [
      new EmbedBuilder().setColor(0x5865f2).setTitle('Blackjack').setDescription('Dealing cards...'),
    ]});

    await sleep(600);
    await msg.edit({ embeds: [makeEmbed('Blackjack', 0x5865f2, [player[0]], [dealer[0]], false, bet, w.coins, 'Dealing...')] });
    await sleep(500);
    await msg.edit({ embeds: [makeEmbed('Blackjack', 0x5865f2, player, [dealer[0]], false, bet, w.coins, 'Dealing...')] });
    await sleep(500);
    await msg.edit({ embeds: [makeEmbed('Blackjack', 0x5865f2, player, dealer, true, bet, w.coins)] });

    const playerVal = handValue(player);

    // Natural blackjack
    if (playerVal === 21) {
      const payout = Math.floor(bet * 2.5);
      w.coins += payout;
      w.totalEarned = (w.totalEarned || 0) + payout;
      saveWallet(guildId, userId, w);
      await sleep(400);
      return msg.edit({ embeds: [
        makeEmbed('Blackjack! Natural 21!', 0xf1c40f, player, dealer, false, bet, w.coins, `Won ${payout} coins! (2.5x)`)
      ]});
    }

    // Hit / Stand buttons
    const row = () => new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('bj_hit').setLabel('Hit').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('bj_stand').setLabel('Stand').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('bj_double').setLabel('Double Down').setStyle(ButtonStyle.Danger)
        .setDisabled(w.coins < bet), // can only double if they can afford it
    );

    await msg.edit({ embeds: [makeEmbed('Your turn', 0x5865f2, player, dealer, true, bet, w.coins)], components: [row()] });

    const collector = msg.createMessageComponentCollector({
      filter: i => i.user.id === userId,
      time: 60_000,
    });

    let currentBet = bet;
    let doubled = false;

    collector.on('collect', async (btn) => {
      await btn.deferUpdate();

      if (btn.customId === 'bj_hit' || (btn.customId === 'bj_double' && !doubled)) {
        if (btn.customId === 'bj_double') {
          // Double down — double the bet, take exactly one more card
          if (w.coins >= currentBet) {
            w.coins -= currentBet;
            w.totalSpent = (w.totalSpent || 0) + currentBet;
            currentBet *= 2;
            doubled = true;
            saveWallet(guildId, userId, w);
          }
        }

        player.push(deck.pop());
        const pv = handValue(player);

        if (pv > 21) {
          // Bust
          collector.stop('bust');
          await msg.edit({ embeds: [makeEmbed('Bust!', 0xed4245, player, dealer, false, currentBet, w.coins, `Bust! Lost ${currentBet} coins.`)], components: [] });
          return;
        }

        if (pv === 21 || doubled) {
          collector.stop('stand');
          return;
        }

        await msg.edit({ embeds: [makeEmbed('Your turn', 0x5865f2, player, dealer, true, currentBet, w.coins)], components: [row()] });
      }

      if (btn.customId === 'bj_stand') {
        collector.stop('stand');
      }
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'bust') return; // already handled above
      if (reason === 'time') {
        await msg.edit({ embeds: [makeEmbed('Timed out', 0x95a5a6, player, dealer, false, currentBet, w.coins, 'Game timed out.')], components: [] });
        return;
      }

      // Dealer plays — must hit until 17
      await msg.edit({ embeds: [makeEmbed('Dealer\'s turn...', 0x5865f2, player, dealer, false, currentBet, w.coins)], components: [] });

      while (handValue(dealer) < 17) {
        await sleep(700);
        dealer.push(deck.pop());
        await msg.edit({ embeds: [makeEmbed('Dealer drawing...', 0x5865f2, player, dealer, false, currentBet, w.coins)] });
      }

      await sleep(500);

      const pv = handValue(player);
      const dv = handValue(dealer);
      let outcome, color, payout = 0;

      if (dv > 21) {
        outcome = `Dealer busts! You win **${currentBet * 2} coins**!`;
        color   = 0x57f287;
        payout  = currentBet * 2;
      } else if (pv > dv) {
        outcome = `You win! **${currentBet * 2} coins**!`;
        color   = 0x57f287;
        payout  = currentBet * 2;
      } else if (pv === dv) {
        outcome = `Push — bet returned.`;
        color   = 0xfee75c;
        payout  = currentBet;
      } else {
        outcome = `Dealer wins. You lost **${currentBet} coins**.`;
        color   = 0xed4245;
      }

      if (payout > 0) {
        w.coins += payout;
        w.totalEarned = (w.totalEarned || 0) + payout;
        saveWallet(guildId, userId, w);
      }

      await msg.edit({ embeds: [makeEmbed(
        `You: ${pv}  |  Dealer: ${dv}`, color, player, dealer, false, currentBet, w.coins, outcome
      )], components: [] });
    });
  },
};