'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('resume')
 .setDescription('Resume the paused track'),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 if (!queue) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c).setDescription(' Nothing in queue.'),
 ], ephemeral: true });
 }

 if (!queue.node.isPaused()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c).setDescription(' Not paused. Use `/pause` first.'),
 ], ephemeral: true });
 }

 queue.node.resume();

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0x57f287)
 .setTitle('▶ Resumed')
 .setDescription(`Resumed **${queue.currentTrack?.title ?? 'track'}**`)
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue) return message.reply(' Nothing in queue.');
 if (!queue.node.isPaused()) return message.reply(' Not paused.');
 queue.node.resume();
 return message.reply(`▶ Resumed **${queue.currentTrack?.title ?? 'track'}**`);
 },
};
