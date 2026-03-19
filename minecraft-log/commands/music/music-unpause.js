'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('music-unpause')
 .setDescription('Resume paused music'),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 if (!queue) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c)
 .setTitle(' Nothing in Queue')
 .setDescription('There is no music in the queue. Use `/music-play` to add a song.')
 .setTimestamp(),
 ], ephemeral: true });
 }

 if (!queue.node.isPaused()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c)
 .setTitle(' Not Paused')
 .setDescription('Music is not paused. Use `/music-pause` to pause it.')
 .setTimestamp(),
 ], ephemeral: true });
 }

 queue.node.resume();

 const track = queue.currentTrack;
 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0x57f287)
 .setTitle('▶ Music Resumed')
 .setDescription(`Resumed **${track?.title ?? 'current track'}**`)
 .addFields(
 { name: 'Resumed by', value: `<@${interaction.user.id}>`, inline: true },
 { name: 'Pause with', value: '`/music-pause`', inline: true },
 )
 .setThumbnail(track?.thumbnail ?? null)
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue) return message.reply(' Nothing in queue.');
 if (!queue.node.isPaused()) return message.reply(' Not paused. Use `?music-pause`.');
 queue.node.resume();
 return message.reply(`▶ Resumed **${queue.currentTrack?.title ?? 'track'}**`);
 },
};
