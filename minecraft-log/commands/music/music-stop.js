'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('music-stop')
 .setDescription('Stop music, clear the queue and disconnect the bot'),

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

 const track = queue.currentTrack;
 const vcName = interaction.guild.members.me?.voice?.channel?.name ?? 'voice channel';
 queue.delete();

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0xed4245)
 .setTitle('⏹ Music Stopped')
 .setDescription(`Stopped playback and disconnected from **${vcName}**`)
 .addFields(
 { name: 'Last track', value: track?.title ?? 'Unknown', inline: true },
 { name: 'Stopped by', value: `<@${interaction.user.id}>`, inline: true },
 )
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue?.isPlaying()) return message.reply(' Nothing is playing.');
 const track = queue.currentTrack;
 queue.delete();
 return message.reply(`⏹ Stopped **${track?.title ?? 'music'}** and cleared the queue.`);
 },
};
