'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('pause')
 .setDescription('Pause the current track'),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 if (!queue?.isPlaying()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c).setDescription(' Nothing is playing right now.'),
 ], ephemeral: true });
 }

 if (queue.node.isPaused()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c).setDescription(' Already paused. Use `/resume` to unpause.'),
 ], ephemeral: true });
 }

 queue.node.pause();

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0xfee75c)
 .setTitle('⏸ Paused')
 .setDescription(`Paused **${queue.currentTrack?.title ?? 'track'}**`)
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue?.isPlaying()) return message.reply(' Nothing is playing.');
 if (queue.node.isPaused()) return message.reply(' Already paused.');
 queue.node.pause();
 return message.reply(`⏸ Paused **${queue.currentTrack?.title ?? 'track'}**`);
 },
};
