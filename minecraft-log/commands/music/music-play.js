'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('music-play')
    .setDescription('Play a song — bot joins your voice channel automatically')
    .addStringOption(opt =>
      opt.setName('query')
        .setDescription('Song name or Spotify/SoundCloud URL')
        .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply();
    const { player } = require('../../index');

    const vc = interaction.member?.voice?.channel;
    if (!vc) {
      return interaction.editReply({ embeds: [
        new EmbedBuilder().setColor(0xed4245)
          .setTitle('Not in Voice Channel')
          .setDescription('You need to join a voice channel first — the bot will follow you in.')
          .setTimestamp(),
      ] });
    }

    const query = interaction.options.getString('query', true);

    try {
      const { track } = await player.play(vc, query, {
        nodeOptions: {
          metadata: { channel: interaction.channel },
          selfDeaf: true,
          volume: 80,
          leaveOnEmpty: true,
          leaveOnEmptyCooldown: 30_000,
          leaveOnEnd: true,
          leaveOnEndCooldown: 30_000,
        },
      });

      return interaction.editReply({ embeds: [
        new EmbedBuilder()
          .setColor(0x57f287)
          .setTitle('Music Started')
          .setDescription(`Bot joined **${vc.name}** and is playing music!`)
          .addFields(
            { name: 'Track',     value: track.title    || 'Unknown', inline: true },
            { name: 'Author',    value: track.author   || 'Unknown', inline: true },
            { name: 'Duration',  value: track.duration || 'Unknown', inline: true },
            { name: 'Channel',   value: vc.name,                     inline: true },
            { name: 'Queued by', value: `<@${interaction.user.id}>`, inline: true },
          )
          .setThumbnail(track.thumbnail || null)
          .setFooter({ text: 'Use /music-pause to pause | /music-unpause to resume | /music-stop to stop' })
          .setTimestamp(),
      ] });
    } catch (err) {
      return interaction.editReply({ embeds: [
        new EmbedBuilder().setColor(0xed4245)
          .setTitle('Could Not Play')
          .setDescription(`${err.message}\n\nTry searching by song name instead of a URL.`),
      ] });
    }
  },

  async executePrefix(message, args) {
    const { player } = require('../../index');
    if (!args.length) return message.reply('Usage: ?music-play <song name>');
    const vc = message.member?.voice?.channel;
    if (!vc) return message.reply('Join a voice channel first.');
    const query = args.join(' ');
    try {
      const { track } = await player.play(vc, query, {
        nodeOptions: { metadata: { channel: message.channel }, selfDeaf: true, volume: 80 },
      });
      return message.reply(`Playing **${track.title}** in **${vc.name}**`);
    } catch (err) {
      return message.reply(`Could not play: ${err.message}`);
    }
  },
};