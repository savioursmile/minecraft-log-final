'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('nowplaying')
 .setDescription('Show the currently playing track'),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 if (!queue?.isPlaying()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c).setDescription(' Nothing is playing right now.'),
 ], ephemeral: true });
 }

 const track = queue.currentTrack;
 const progress = queue.node.createProgressBar();

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0x5865f2)
 .setTitle(' Now Playing')
 .addFields(
 { name: 'Track', value: track.title, inline: true },
 { name: 'Author', value: track.author, inline: true },
 { name: 'Duration', value: track.duration, inline: true },
 )
 .setDescription(progress ?? '')
 .setThumbnail(track.thumbnail)
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue?.isPlaying()) return message.reply(' Nothing is playing.');
 const track = queue.currentTrack;
 return message.reply(` **${track.title}** by ${track.author} \`[${track.duration}]\``);
 },
};
