'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('slowmode')
 .setDescription('Set slowmode in this channel')
 .addIntegerOption(o => o.setName('seconds').setDescription('Seconds between messages (0 to disable)').setRequired(true).setMinValue(0).setMaxValue(21600)),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const seconds = interaction.options.getInteger('seconds');
 await interaction.channel.setRateLimitPerUser(seconds);

 if (seconds === 0) {
 return interaction.editReply({ content: `Slowmode disabled in ${interaction.channel}.` });
 }
 const label = seconds >= 3600 ? `${seconds / 3600}h` : seconds >= 60 ? `${seconds / 60}m` : `${seconds}s`;
 return interaction.editReply({ content: `Slowmode set to **${label}** in ${interaction.channel}.` });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const seconds = parseInt(args[0]);
 if (isNaN(seconds) || seconds < 0 || seconds > 21600) {
 return message.reply('Usage: `?slowmode <0-21600>` (seconds)');
 }
 await message.channel.setRateLimitPerUser(seconds);
 const label = seconds === 0 ? 'disabled' : seconds >= 3600 ? `${seconds / 3600}h` : seconds >= 60 ? `${seconds / 60}m` : `${seconds}s`;
 return message.reply(`Slowmode ${label === 'disabled' ? 'disabled' : `set to **${label}**`}.`);
 },
};