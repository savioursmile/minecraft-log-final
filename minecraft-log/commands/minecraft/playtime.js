'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getTotalPlaytime, getLastSession, getStats, formatDuration } = require('../../utils/playerStats');
const { resolveDisplayName } = require('../setup/user_assign');
const fs = require('fs');
const path = require('path');

const STATS_FILE = path.join(__dirname, '../../data/stats.json');

function loadStats() {
 try { return JSON.parse(fs.readFileSync(STATS_FILE, 'utf8')); } catch { return {}; }
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('playtime')
 .setDescription('Check Minecraft playtime for a player')
 .addStringOption(o => o.setName('username').setDescription('Minecraft username (leave blank for leaderboard)').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply();
 const guildId = interaction.guildId;
 const username = interaction.options.getString('username');

 if (username) {
 // Single player lookup
 const stats = getStats(guildId, username);
 const totalMs = (stats.sessionHistory ?? []).reduce((s, e) => s + e.durationMs, 0);
 const last = getLastSession(guildId, username);
 const sessions = stats.sessionHistory?.length ?? 0;

 return interaction.editReply({ embeds: [
 new EmbedBuilder()
 .setTitle(`⏱ Playtime — ${username}`)
 .setColor(0x5865f2)
 .addFields(
 { name: 'Total Playtime', value: formatDuration(totalMs) || 'No data', inline: true },
 { name: 'Sessions', value: `${sessions}`, inline: true },
 { name: 'K/D', value: `${stats.kills ?? 0} kills / ${stats.deaths ?? 0} deaths`, inline: true },
 ...(last ? [{ name: 'Last Session', value: `${last.duration} — <t:${Math.floor(new Date(last.time).getTime() / 1000)}:R>` }] : []),
 )
 .setTimestamp(),
 ]});
 }

 // Leaderboard
 const allStats = loadStats();
 const guildData = allStats[guildId] ?? {};

 const players = Object.entries(guildData)
 .map(([mcUser, data]) => ({
 mcUser,
 totalMs: (data.sessionHistory ?? []).reduce((s, e) => s + e.durationMs, 0),
 }))
 .filter(p => p.totalMs > 0)
 .sort((a, b) => b.totalMs - a.totalMs)
 .slice(0, 10);

 if (!players.length) {
 return interaction.editReply({ content: 'No playtime data recorded yet.' });
 }

 const medals = ['', '', ''];
 const rows = players.map((p, i) =>
 `${medals[i] ?? `${i + 1}.`} **${p.mcUser}** — ${formatDuration(p.totalMs)}`
 ).join('\n');

 return interaction.editReply({ embeds: [
 new EmbedBuilder()
 .setTitle('⏱ Playtime Leaderboard')
 .setColor(0x5865f2)
 .setDescription(rows)
 .setTimestamp(),
 ]});
 },

 async executePrefix(message, args) {
 const guildId = message.guild.id;
 const username = args[0];

 if (username) {
 const stats = getStats(guildId, username);
 const totalMs = (stats.sessionHistory ?? []).reduce((s, e) => s + e.durationMs, 0);
 return message.reply({ embeds: [
 new EmbedBuilder().setTitle(`⏱ ${username}`)
 .setColor(0x5865f2)
 .addFields(
 { name: 'Total Playtime', value: formatDuration(totalMs) || 'No data', inline: true },
 { name: 'K/D', value: `${stats.kills ?? 0}/${stats.deaths ?? 0}`, inline: true },
 ).setTimestamp(),
 ]});
 }

 const allStats = loadStats();
 const guildData = allStats[guildId] ?? {};
 const players = Object.entries(guildData)
 .map(([mcUser, data]) => ({ mcUser, totalMs: (data.sessionHistory ?? []).reduce((s, e) => s + e.durationMs, 0) }))
 .filter(p => p.totalMs > 0)
 .sort((a, b) => b.totalMs - a.totalMs)
 .slice(0, 5);

 if (!players.length) return message.reply('No playtime data yet.');
 return message.reply(players.map((p, i) => `${i + 1}. **${p.mcUser}** — ${formatDuration(p.totalMs)}`).join('\n'));
 },
};