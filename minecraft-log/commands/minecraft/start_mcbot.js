const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('start_mcbot')
 .setDescription('Connect the Minecraft bot to the server'),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 // Lazy-require to avoid circular dependency at load time
 const { mcBotController } = require('../../index');

 if (mcBotController.isRunning()) {
 const embed = new EmbedBuilder()
 .setTitle('Already Running')
 .setDescription('The Minecraft bot is already connected (or connecting).')
 .setColor(0xfee75c)
 .setTimestamp();
 return interaction.editReply({ embeds: [embed] });
 }

 mcBotController.start();

 const embed = new EmbedBuilder()
 .setTitle('MC Bot Starting')
 .setDescription('The Minecraft bot is now connecting to the server.')
 .setColor(0x57f287)
 .addFields({ name: 'Started By', value: `<@${interaction.user.id}>`, inline: true })
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message) {
 const { denyIfNoAccess } = require('../../utils/adminCheck');
 if (await denyIfNoAccess(message)) return;

 const { mcBotController } = require('../../index');

 if (mcBotController.isRunning()) {
 return message.reply('The Minecraft bot is already running.');
 }

 mcBotController.start();
 return message.reply(' Minecraft bot is now connecting.');
 },
};