const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');
const fs = require('fs');
const path = require('path');

const LEVELS_FILE = path.join(__dirname, '../data/levels.json');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('level_reset')
 .setDescription('Reset a user\'s level and achievements')
 .addUserOption(o => o.setName('user').setDescription('User to reset').setRequired(true)),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const target = interaction.options.getUser('user');
 const guildId = interaction.guildId;

 if (!fs.existsSync(LEVELS_FILE)) return interaction.editReply({ content: 'No level data exists yet.' });

 const levels = JSON.parse(fs.readFileSync(LEVELS_FILE, 'utf8'));
 if (!levels[guildId]?.[target.id]) {
 return interaction.editReply({ content: `<@${target.id}> has no level data to reset.` });
 }

 const old = { ...levels[guildId][target.id] };
 levels[guildId][target.id] = {
 mcUsername: old.mcUsername,
 level: 0,
 totalAchievements: 0,
 achievements: [],
 };

 fs.writeFileSync(LEVELS_FILE, JSON.stringify(levels, null, 2));

 const embed = new EmbedBuilder()
 .setTitle('Level Reset')
 .setColor(0xfee75c)
 .setDescription(`<@${target.id}>'s level has been reset.`)
 .addFields(
 { name: 'Previous Level', value: `${old.level}`, inline: true },
 { name: 'Previous Achievements', value: `${old.totalAchievements}`, inline: true },
 { name: 'Reset By', value: `<@${interaction.user.id}>`, inline: true },
 )
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const target = message.mentions.users.first();
 const guildId = message.guild.id;
 if (!target) return message.reply('Please mention a user.');

 if (!fs.existsSync(LEVELS_FILE)) return message.reply('No level data exists yet.');

 const levels = JSON.parse(fs.readFileSync(LEVELS_FILE, 'utf8'));
 if (!levels[guildId]?.[target.id]) return message.reply(`<@${target.id}> has no level data.`);

 const old = { ...levels[guildId][target.id] };
 levels[guildId][target.id] = {
 mcUsername: old.mcUsername,
 level: 0,
 totalAchievements: 0,
 achievements: [],
 };

 fs.writeFileSync(LEVELS_FILE, JSON.stringify(levels, null, 2));

 const embed = new EmbedBuilder()
 .setTitle('Level Reset')
 .setColor(0xfee75c)
 .setDescription(`<@${target.id}>'s level has been reset.`)
 .addFields(
 { name: 'Previous Level', value: `${old.level}`, inline: true },
 { name: 'Previous Achievements', value: `${old.totalAchievements}`, inline: true },
 )
 .setTimestamp();

 return message.reply({ embeds: [embed] });
 },
};