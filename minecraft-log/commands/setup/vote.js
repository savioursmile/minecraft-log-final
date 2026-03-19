'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('vote')
 .setDescription('Start a quick yes/no vote')
 .addStringOption(o => o.setName('question').setDescription('What to vote on').setRequired(true))
 .addIntegerOption(o => o.setName('duration').setDescription('Duration in minutes (default: 5)').setMinValue(1).setMaxValue(60).setRequired(false)),

 async execute(interaction) {
 const question = interaction.options.getString('question');
 const durationMins = interaction.options.getInteger('duration') ?? 5;
 const endsAt = Math.floor((Date.now() + durationMins * 60000) / 1000);

 const votes = { yes: new Set(), no: new Set(), maybe: new Set() };

 function buildEmbed(closed = false) {
 const total = votes.yes.size + votes.no.size + votes.maybe.size;
 const pct = (n) => total > 0 ? Math.round((n / total) * 100) : 0;
 return new EmbedBuilder()
 .setTitle((closed ? ' (Closed) ' : ' ') + question)
 .setColor(closed ? 0x57f287 : 0x5865f2)
 .addFields(
 { name: ' Yes', value: `${votes.yes.size} (${pct(votes.yes.size)}%)`, inline: true },
 { name: ' No', value: `${votes.no.size} (${pct(votes.no.size)}%)`, inline: true },
 { name: ' Maybe', value: `${votes.maybe.size} (${pct(votes.maybe.size)}%)`, inline: true },
 )
 .setFooter({ text: `${total} vote${total !== 1 ? 's' : ''} • ${closed ? 'Closed' : 'Ends'}` })
 .setTimestamp(endsAt * 1000);
 }

 function buildRow(disabled = false) {
 return new ActionRowBuilder().addComponents(
 new ButtonBuilder().setCustomId('vote_yes').setLabel('Yes').setStyle(ButtonStyle.Success).setDisabled(disabled),
 new ButtonBuilder().setCustomId('vote_no').setLabel('No').setStyle(ButtonStyle.Danger).setDisabled(disabled),
 new ButtonBuilder().setCustomId('vote_maybe').setLabel('Maybe').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
 );
 }

 await interaction.reply({ embeds: [buildEmbed()], components: [buildRow()] });
 const msg = await interaction.fetchReply();
 const collector = msg.createMessageComponentCollector({ time: durationMins * 60000 });

 collector.on('collect', async (btn) => {
 const choice = btn.customId.split('_')[1];
 for (const set of Object.values(votes)) set.delete(btn.user.id);
 votes[choice].add(btn.user.id);
 await btn.update({ embeds: [buildEmbed()], components: [buildRow()] });
 });

 collector.on('end', async () => {
 await msg.edit({ embeds: [buildEmbed(true)], components: [buildRow(true)] }).catch(() => {});
 });
 },

 async executePrefix(message, args) {
 const question = args.join(' ');
 if (!question) return message.reply('Usage: `?vote <question>`');

 const durationMins = 5;
 const endsAt = Math.floor((Date.now() + durationMins * 60000) / 1000);
 const votes = { yes: new Set(), no: new Set(), maybe: new Set() };

 function buildEmbed(closed = false) {
 const total = votes.yes.size + votes.no.size + votes.maybe.size;
 const pct = (n) => total > 0 ? Math.round((n / total) * 100) : 0;
 return new EmbedBuilder()
 .setTitle((closed ? ' (Closed) ' : ' ') + question)
 .setColor(closed ? 0x57f287 : 0x5865f2)
 .addFields(
 { name: ' Yes', value: `${votes.yes.size} (${pct(votes.yes.size)}%)`, inline: true },
 { name: ' No', value: `${votes.no.size} (${pct(votes.no.size)}%)`, inline: true },
 { name: ' Maybe', value: `${votes.maybe.size} (${pct(votes.maybe.size)}%)`, inline: true },
 )
 .setFooter({ text: `Ends` }).setTimestamp(endsAt * 1000);
 }

 function buildRow(disabled = false) {
 return new ActionRowBuilder().addComponents(
 new ButtonBuilder().setCustomId('vote_yes').setLabel('Yes').setStyle(ButtonStyle.Success).setDisabled(disabled),
 new ButtonBuilder().setCustomId('vote_no').setLabel('No').setStyle(ButtonStyle.Danger).setDisabled(disabled),
 new ButtonBuilder().setCustomId('vote_maybe').setLabel('Maybe').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
 );
 }

 const msg = await message.reply({ embeds: [buildEmbed()], components: [buildRow()] });
 const collector = msg.createMessageComponentCollector({ time: durationMins * 60000 });

 collector.on('collect', async (btn) => {
 const choice = btn.customId.split('_')[1];
 for (const set of Object.values(votes)) set.delete(btn.user.id);
 votes[choice].add(btn.user.id);
 await btn.update({ embeds: [buildEmbed()], components: [buildRow()] });
 });

 collector.on('end', async () => {
 await msg.edit({ embeds: [buildEmbed(true)], components: [buildRow(true)] }).catch(() => {});
 });
 },
};