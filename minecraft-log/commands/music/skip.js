'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('skip')
 .setDescription('Skip the current track'),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 if (!queue?.isPlaying()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c).setDescription(' Nothing is playing right now.'),
 ], ephemeral: true });
 }

 const current = queue.currentTrack;
 queue.node.skip();

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0x57f287)
 .setTitle('⏭ Skipped')
 .setDescription(`Skipped **${current?.title ?? 'track'}**`)
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue?.isPlaying()) return message.reply(' Nothing is playing.');
 const current = queue.currentTrack;
 queue.node.skip();
 return message.reply(`⏭ Skipped **${current?.title ?? 'track'}**`);
 },
};
