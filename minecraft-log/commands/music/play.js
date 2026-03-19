'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play a song in your voice channel')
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
        new EmbedBuilder().setColor(0xed4245).setDescription('You must be in a voice channel first.'),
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
          .setTitle('Added to Queue')
          .addFields(
            { name: 'Track',    value: track.title  || 'Unknown', inline: true },
            { name: 'Author',   value: track.author || 'Unknown', inline: true },
            { name: 'Duration', value: track.duration || 'Unknown', inline: true },
            { name: 'Queued by', value: `<@${interaction.user.id}>`, inline: true },
          )
          .setThumbnail(track.thumbnail || null)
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
    if (!args.length) return message.reply('Usage: ?play <song name>');
    const vc = message.member?.voice?.channel;
    if (!vc) return message.reply('You must be in a voice channel first.');
    const query = args.join(' ');
    try {
      const { track } = await player.play(vc, query, {
        nodeOptions: { metadata: { channel: message.channel }, selfDeaf: true, volume: 80 },
      });
      return message.reply(`Now queuing: **${track.title}** by ${track.author}`);
    } catch (err) {
      return message.reply(`Could not play: ${err.message}`);
    }
  },
};