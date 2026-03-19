const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('end_mcbot')
 .setDescription('Disconnect the Minecraft bot from the server'),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const { mcBotController } = require('../../index');

 if (!mcBotController.isRunning()) {
 const embed = new EmbedBuilder()
 .setTitle('Already Stopped')
 .setDescription('The Minecraft bot is not currently running.')
 .setColor(0xfee75c)
 .setTimestamp();
 return interaction.editReply({ embeds: [embed] });
 }

 // Stop is async — gracefully closes the socket
 await mcBotController.stop();

 const embed = new EmbedBuilder()
 .setTitle('MC Bot Stopped')
 .setDescription('The Minecraft bot has been disconnected and will not reconnect until `/start_mcbot` is used.')
 .setColor(0xed4245)
 .addFields({ name: 'Stopped By', value: `<@${interaction.user.id}>`, inline: true })
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message) {
 const { denyIfNoAccess } = require('../../utils/adminCheck');
 if (await denyIfNoAccess(message)) return;

 const { mcBotController } = require('../../index');

 if (!mcBotController.isRunning()) {
 return message.reply('The Minecraft bot is not running.');
 }

 await mcBotController.stop();
 return message.reply('Minecraft bot has been disconnected.');
 },
};