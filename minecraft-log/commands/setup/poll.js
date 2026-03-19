'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('poll')
 .setDescription('Create a poll with up to 4 options')
 .addStringOption(o => o.setName('question').setDescription('The poll question').setRequired(true))
 .addStringOption(o => o.setName('option1').setDescription('First option').setRequired(true))
 .addStringOption(o => o.setName('option2').setDescription('Second option').setRequired(true))
 .addStringOption(o => o.setName('option3').setDescription('Third option (optional)').setRequired(false))
 .addStringOption(o => o.setName('option4').setDescription('Fourth option (optional)').setRequired(false))
 .addIntegerOption(o => o.setName('duration').setDescription('Poll duration in minutes (default: 60)').setRequired(false).setMinValue(1).setMaxValue(1440)),

 async execute(interaction) {
 const question = interaction.options.getString('question');
 const options = [
 interaction.options.getString('option1'),
 interaction.options.getString('option2'),
 interaction.options.getString('option3'),
 interaction.options.getString('option4'),
 ].filter(Boolean);

 const durationMins = interaction.options.getInteger('duration') ?? 60;
 const endsAt = Math.floor((Date.now() + durationMins * 60000) / 1000);

 const votes = Object.fromEntries(options.map((_, i) => [i, new Set()]));
 const emojis = ['A', 'B', 'C', 'D'];

 function buildEmbed() {
 const total = Object.values(votes).reduce((s, v) => s + v.size, 0);
 return new EmbedBuilder()
 .setTitle(' ' + question)
 .setColor(0x5865f2)
 .setDescription(options.map((opt, i) => {
 const count = votes[i].size;
 const pct = total > 0 ? Math.round((count / total) * 100) : 0;
 const bar = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));
 return `${emojis[i]} **${opt}**\n\`${bar}\` ${count} vote${count !== 1 ? 's' : ''} (${pct}%)`;
 }).join('\n\n'))
 .setFooter({ text: `${total} total vote${total !== 1 ? 's' : ''} • Ends` })
 .setTimestamp(endsAt * 1000);
 }

 function buildRow(disabled = false) {
 return new ActionRowBuilder().addComponents(
 options.map((opt, i) =>
 new ButtonBuilder()
 .setCustomId(`poll_${i}`)
 .setLabel(opt.slice(0, 80))
 .setStyle(ButtonStyle.Primary)
 .setDisabled(disabled)
 )
 );
 }

 await interaction.reply({ embeds: [buildEmbed()], components: [buildRow()] });
 const msg = await interaction.fetchReply();

 const collector = msg.createMessageComponentCollector({ time: durationMins * 60000 });

 collector.on('collect', async (btn) => {
 const idx = parseInt(btn.customId.split('_')[1]);

 // Remove previous vote from this user
 for (const set of Object.values(votes)) set.delete(btn.user.id);
 votes[idx].add(btn.user.id);

 await btn.update({ embeds: [buildEmbed()], components: [buildRow()] });
 });

 collector.on('end', async () => {
 const total = Object.values(votes).reduce((s, v) => s + v.size, 0);
 const winnerIdx = Object.entries(votes).sort((a, b) => b[1].size - a[1].size)[0][0];
 const finalEmbed = buildEmbed()
 .setTitle(' (Closed) ' + question)
 .setColor(0x57f287)
 .addFields({ name: 'Winner', value: `${emojis[winnerIdx]} ${options[winnerIdx]}` });

 await msg.edit({ embeds: [finalEmbed], components: [buildRow(true)] }).catch(() => {});
 });
 },

 async executePrefix(message, args) {
 if (args.length < 3) {
 return message.reply('Usage: `?poll "Question" "Option 1" "Option 2" ["Option 3"] ["Option 4"]`');
 }

 // Parse quoted strings
 const parts = [...args.join(' ').matchAll(/"([^"]+)"/g)].map(m => m[1]);
 if (parts.length < 3) {
 return message.reply('Wrap each option in quotes: `?poll "PvP on?" "Yes" "No"`');
 }

 const [question, ...options] = parts;
 const durationMins = 60;
 const endsAt = Math.floor((Date.now() + durationMins * 60000) / 1000);
 const votes = Object.fromEntries(options.slice(0, 4).map((_, i) => [i, new Set()]));
 const emojis = ['A', 'B', 'C', 'D'];

 function buildEmbed() {
 const total = Object.values(votes).reduce((s, v) => s + v.size, 0);
 return new EmbedBuilder()
 .setTitle(' ' + question)
 .setColor(0x5865f2)
 .setDescription(options.slice(0, 4).map((opt, i) => {
 const count = votes[i].size;
 const pct = total > 0 ? Math.round((count / total) * 100) : 0;
 const bar = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));
 return `${emojis[i]} **${opt}**\n\`${bar}\` ${count} votes (${pct}%)`;
 }).join('\n\n'))
 .setFooter({ text: `Ends` })
 .setTimestamp(endsAt * 1000);
 }

 function buildRow(disabled = false) {
 return new ActionRowBuilder().addComponents(
 options.slice(0, 4).map((opt, i) =>
 new ButtonBuilder()
 .setCustomId(`poll_${i}`)
 .setLabel(opt.slice(0, 80))
 .setStyle(ButtonStyle.Primary)
 .setDisabled(disabled)
 )
 );
 }

 const msg = await message.reply({ embeds: [buildEmbed()], components: [buildRow()] });
 const collector = msg.createMessageComponentCollector({ time: durationMins * 60000 });

 collector.on('collect', async (btn) => {
 const idx = parseInt(btn.customId.split('_')[1]);
 for (const set of Object.values(votes)) set.delete(btn.user.id);
 votes[idx].add(btn.user.id);
 await btn.update({ embeds: [buildEmbed()], components: [buildRow()] });
 });

 collector.on('end', async () => {
 const winnerIdx = Object.entries(votes).sort((a, b) => b[1].size - a[1].size)[0][0];
 const finalEmbed = buildEmbed()
 .setTitle(' (Closed) ' + question)
 .setColor(0x57f287)
 .addFields({ name: 'Winner', value: `${emojis[winnerIdx]} ${options[winnerIdx]}` });
 await msg.edit({ embeds: [finalEmbed], components: [buildRow(true)] }).catch(() => {});
 });
 },
};