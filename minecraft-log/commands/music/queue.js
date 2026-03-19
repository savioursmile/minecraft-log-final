'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('queue')
 .setDescription('Show the current music queue')
 .addIntegerOption(opt =>
 opt.setName('page').setDescription('Page number').setMinValue(1)
 ),

 async execute(interaction) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(interaction.guildId);

 if (!queue?.isPlaying()) {
 return interaction.reply({ embeds: [
 new EmbedBuilder().setColor(0xfee75c).setDescription(' Nothing is playing right now.'),
 ], ephemeral: true });
 }

 const page = (interaction.options.getInteger('page') ?? 1) - 1;
 const PAGE_SIZE = 10;
 const tracks = queue.tracks.toArray();
 const total = tracks.length;
 const start = page * PAGE_SIZE;
 const slice = tracks.slice(start, start + PAGE_SIZE);

 const lines = slice.map((t, i) =>
 `**${start + i + 1}.** ${t.title} — *${t.author}* \`[${t.duration}]\``
 ).join('\n') || '*Queue is empty*';

 const current = queue.currentTrack;

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0x5865f2)
 .setTitle(' Music Queue')
 .addFields(
 { name: '▶ Now Playing', value: current ? `${current.title} \`[${current.duration}]\`` : 'Nothing' },
 { name: `Up Next (${total} tracks)`, value: lines },
 )
 .setFooter({ text: `Page ${page + 1} of ${Math.max(1, Math.ceil(total / PAGE_SIZE))}` })
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 const { useMainPlayer } = require('discord-player');
 const player = useMainPlayer();
 const queue = player.nodes.get(message.guildId);
 if (!queue?.isPlaying()) return message.reply(' Nothing is playing.');
 const current = queue.currentTrack;
 const tracks = queue.tracks.toArray().slice(0, 10);
 const lines = tracks.map((t, i) => `${i + 1}. ${t.title}`).join('\n') || 'Empty';
 return message.reply(`▶ **${current?.title}**\n\n**Queue:**\n${lines}`);
 },
};
