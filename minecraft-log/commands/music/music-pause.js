'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('music-pause')
 .setDescription('Pause the currently playing music'),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 if (!queue?.isPlaying()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c)
 .setTitle(' Nothing Playing')
 .setDescription('There is no music currently playing.')
 .setTimestamp(),
 ], ephemeral: true });
 }

 if (queue.node.isPaused()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c)
 .setTitle(' Already Paused')
 .setDescription('Music is already paused. Use `/music-unpause` to resume.')
 .setTimestamp(),
 ], ephemeral: true });
 }

 queue.node.pause();

 const track = queue.currentTrack;
 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0xfee75c)
 .setTitle('⏸ Music Paused')
 .setDescription(`Paused **${track?.title ?? 'current track'}**`)
 .addFields(
 { name: 'Paused by', value: `<@${interaction.user.id}>`, inline: true },
 { name: 'Resume with', value: '`/music-unpause`', inline: true },
 )
 .setThumbnail(track?.thumbnail ?? null)
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue?.isPlaying()) return message.reply(' Nothing is playing.');
 if (queue.node.isPaused()) return message.reply(' Already paused. Use `?music-unpause`.');
 queue.node.pause();
 return message.reply(`⏸ Paused **${queue.currentTrack?.title ?? 'track'}**`);
 },
};
