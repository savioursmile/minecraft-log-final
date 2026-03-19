'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('stop')
 .setDescription('Stop music and clear the queue'),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 if (!queue?.isPlaying()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c).setDescription(' Nothing is playing right now.'),
 ], ephemeral: true });
 }

 queue.delete();

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0xed4245)
 .setTitle('⏹ Stopped')
 .setDescription('Music stopped and queue cleared.')
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue?.isPlaying()) return message.reply(' Nothing is playing.');
 queue.delete();
 return message.reply('⏹ Stopped music and cleared queue.');
 },
};
