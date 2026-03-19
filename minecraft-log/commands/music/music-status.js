'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('music-status')
 .setDescription('Show what music is playing and which voice channel the bot is in'),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 const botVc = interaction.guild.members.me?.voice?.channel;

 if (!queue?.isPlaying()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0x5865f2)
 .setTitle(' Music Status')
 .setDescription(botVc
 ? `Bot is in **${botVc.name}** but nothing is playing.\nUse \`/music-play\` to start.`
 : 'No music is playing and the bot is not in a voice channel.\nUse `/music-play` to start.'
 )
 .setTimestamp(),
 ] });
 }

 const track = queue.currentTrack;
 const progress = queue.node.createProgressBar();
 const paused = queue.node.isPaused();
 const upcoming = queue.tracks.toArray().slice(0, 3);

 const embed = new EmbedBuilder()
 .setColor(paused ? 0xfee75c : 0x57f287)
 .setTitle(`${paused ? '⏸ Paused' : '▶ Now Playing'}`)
 .addFields(
 { name: 'Track', value: track.title, inline: true },
 { name: 'Author', value: track.author, inline: true },
 { name: 'Duration', value: track.duration, inline: true },
 { name: 'Channel', value: botVc ? ` ${botVc.name}` : 'Unknown', inline: true },
 { name: 'Status', value: paused ? '⏸ Paused' : '▶ Playing', inline: true },
 { name: 'Queue', value: `${queue.tracks.size} track(s) remaining`, inline: true },
 )
 .setDescription(progress ?? '')
 .setThumbnail(track.thumbnail);

 if (upcoming.length > 0) {
 embed.addFields({
 name: 'Up Next',
 value: upcoming.map((t, i) => `**${i + 1}.** ${t.title}`).join('\n'),
 });
 }

 embed.setFooter({ text: paused ? 'Use /music-unpause to resume' : 'Use /music-pause to pause' })
 .setTimestamp();

 return interaction.reply({ embeds: [embed] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue?.isPlaying()) return message.reply(' Nothing is playing right now.');
 const track = queue.currentTrack;
 const paused = queue.node.isPaused();
 const botVc = message.guild.members.me?.voice?.channel;
 return message.reply(
 `${paused ? '⏸' : '▶'} **${track.title}** by ${track.author} ` +
 `in **${botVc?.name ?? 'voice channel'}** — ${paused ? 'Paused' : 'Playing'}`
 );
 },
};
