'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

function parseDuration(str) {
 const match = str.match(/^(\d+)(s|m|h|d)$/i);
 if (!match) return null;
 const n = parseInt(match[1]);
 const unit = match[2].toLowerCase();
 const ms = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit];
 return n * ms;
}

function formatDuration(ms) {
 if (ms < 60000) return `${ms / 1000}s`;
 if (ms < 3600000) return `${ms / 60000}m`;
 if (ms < 86400000) return `${ms / 3600000}h`;
 return `${ms / 86400000}d`;
}

// Max 24h to avoid memory issues on restart
const MAX_MS = 86400000;

module.exports = {
 data: new SlashCommandBuilder()
 .setName('remind')
 .setDescription('Set a reminder — the bot will DM you')
 .addStringOption(o => o.setName('time').setDescription('When to remind you (e.g. 10m, 2h, 1d)').setRequired(true))
 .addStringOption(o => o.setName('message').setDescription('What to remind you about').setRequired(true)),

 async execute(interaction) {
 const timeStr = interaction.options.getString('time');
 const reminderText = interaction.options.getString('message');
 const ms = parseDuration(timeStr);

 if (!ms) {
 return interaction.reply({ content: 'Invalid time format. Use `10m`, `2h`, `1d` etc.', ephemeral: true });
 }
 if (ms > MAX_MS) {
 return interaction.reply({ content: 'Max reminder time is 24h.', ephemeral: true });
 }

 const fireAt = new Date(Date.now() + ms);

 await interaction.reply({ ephemeral: true, embeds: [
 new EmbedBuilder()
 .setColor(0x5865f2)
 .setTitle('Reminder Set')
 .addFields(
 { name: 'Message', value: reminderText },
 { name: 'Fires in', value: formatDuration(ms), inline: true },
 { name: 'At', value: `<t:${Math.floor(fireAt.getTime() / 1000)}:T>`, inline: true },
 )
 .setTimestamp(),
 ]});

 setTimeout(async () => {
 try {
 await interaction.user.send({ embeds: [
 new EmbedBuilder()
 .setColor(0x57f287)
 .setTitle(' Reminder')
 .setDescription(reminderText)
 .setFooter({ text: 'You asked me to remind you about this' })
 .setTimestamp(),
 ]});
 } catch {
 // DMs closed — try to follow up in channel
 interaction.followUp({ content: `<@${interaction.user.id}> Reminder: ${reminderText}`, ephemeral: false }).catch(() => {});
 }
 }, ms);
 },

 async executePrefix(message, args) {
 const timeStr = args[0];
 const reminderText = args.slice(1).join(' ');

 if (!timeStr || !reminderText) {
 return message.reply('Usage: `?remind <time> <message>` — e.g. `?remind 10m check the oven`');
 }

 const ms = parseDuration(timeStr);
 if (!ms) return message.reply('Invalid time. Use `10m`, `2h`, `1d` etc.');
 if (ms > MAX_MS) return message.reply('Max reminder time is 24h.');

 const fireAt = new Date(Date.now() + ms);
 await message.reply(`Got it! I'll remind you in **${formatDuration(ms)}** (<t:${Math.floor(fireAt.getTime() / 1000)}:T>).`);

 setTimeout(async () => {
 try {
 await message.author.send(` **Reminder:** ${reminderText}`);
 } catch {
 message.channel.send(`<@${message.author.id}> Reminder: ${reminderText}`).catch(() => {});
 }
 }, ms);
 },
};