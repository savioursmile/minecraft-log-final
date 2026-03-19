'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const DAILY_FILE = path.join(__dirname, '../../data/daily.json');
const COOLDOWN_MS = 20 * 60 * 60 * 1000; // 20h (gives some flexibility)

const MESSAGES = [
 'Another day, another grind. Keep it up!',
 'You showed up. That already counts.',
 'Daily claimed. Now go build something.',
 'Consistent. Respect.',
 'The grind never stops.',
 'Back again. Nice.',
 'You\'re on a roll.',
 'Daily done. Go touch some grass... in Minecraft.',
];

function load() {
 if (!fs.existsSync(DAILY_FILE)) fs.writeFileSync(DAILY_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(DAILY_FILE, 'utf8')); } catch { return {}; }
}

function save(data) {
 fs.writeFileSync(DAILY_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('daily')
 .setDescription('Claim your daily reward and keep your streak alive'),

 async execute(interaction) {
 const key = `${interaction.guildId}:${interaction.user.id}`;
 const data = load();
 const now = Date.now();
 const entry = data[key] ?? { lastClaim: 0, streak: 0, total: 0 };

 const elapsed = now - entry.lastClaim;
 if (elapsed < COOLDOWN_MS) {
 const nextIn = Math.ceil((COOLDOWN_MS - elapsed) / 60000);
 return interaction.reply({ ephemeral: true, embeds: [
 new EmbedBuilder().setColor(0xfee75c).setTitle('Already claimed!')
 .setDescription(`You can claim again in **${nextIn >= 60 ? `${Math.floor(nextIn / 60)}h ${nextIn % 60}m` : `${nextIn}m`}**.`)
 .setTimestamp(),
 ]});
 }

 // Break streak if more than 48h since last claim
 const newStreak = elapsed < 48 * 60 * 60 * 1000 ? entry.streak + 1 : 1;
 const xpGain = 10 + Math.min(newStreak * 2, 40); // 10 base, up to +40 for long streaks

 data[key] = { lastClaim: now, streak: newStreak, total: (entry.total ?? 0) + 1 };
 save(data);

 const msg = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
 const streakBonus = newStreak > 1 ? `\n **${newStreak} day streak** — streak bonus applied!` : '';

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0x57f287)
 .setTitle('Daily Claimed!')
 .setDescription(`${msg}${streakBonus}`)
 .addFields(
 { name: 'XP Gained', value: `+${xpGain}`, inline: true },
 { name: 'Streak', value: `${newStreak} day${newStreak !== 1 ? 's' : ''}`, inline: true },
 { name: 'Total Claims', value: `${data[key].total}`, inline: true },
 )
 .setThumbnail(interaction.user.displayAvatarURL())
 .setTimestamp(),
 ]});
 },

 async executePrefix(message) {
 const key = `${message.guild.id}:${message.author.id}`;
 const data = load();
 const now = Date.now();
 const entry = data[key] ?? { lastClaim: 0, streak: 0, total: 0 };

 const elapsed = now - entry.lastClaim;
 if (elapsed < COOLDOWN_MS) {
 const nextIn = Math.ceil((COOLDOWN_MS - elapsed) / 60000);
 return message.reply(`You already claimed today. Next claim in **${nextIn >= 60 ? `${Math.floor(nextIn / 60)}h ${nextIn % 60}m` : `${nextIn}m`}**.`);
 }

 const newStreak = elapsed < 48 * 60 * 60 * 1000 ? entry.streak + 1 : 1;
 const xpGain = 10 + Math.min(newStreak * 2, 40);
 data[key] = { lastClaim: now, streak: newStreak, total: (entry.total ?? 0) + 1 };
 save(data);

 return message.reply({ embeds: [
 new EmbedBuilder().setColor(0x57f287).setTitle('Daily Claimed!')
 .addFields(
 { name: 'XP', value: `+${xpGain}`, inline: true },
 { name: 'Streak', value: `${newStreak}d`, inline: true },
 ).setTimestamp(),
 ]});
 },
};