const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const COMMANDS = [
 {
 category: 'Moderation',
 color: 0xe74c3c,
 commands: [
 { name: '/ban @user reason', desc: 'Permanently ban a user' },
 { name: '/unban @user reason', desc: 'Unban a user' },
 { name: '/tempban @user reason [d] [h] [m]', desc: 'Ban a user for a set duration' },
 { name: '/kick @user reason', desc: 'Kick a user from the server' },
 { name: '/mute @user reason duration', desc: 'Timeout a user' },
 { name: '/unmute @user reason', desc: 'Remove timeout from a user' },
 { name: '/warn @user reason', desc: 'Warn a user' },
 { name: '/unwarn @user index', desc: 'Remove a specific warning' },
 { name: '/warnings @user', desc: 'View all warnings for a user' },
 { name: '/history @user', desc: 'View full mod action history for a user' },
 ],
 },
 {
 category: 'Minecraft',
 color: 0x57f287,
 commands: [
 { name: '/stats [@user | mc_username]', desc: 'View kills, deaths, K/D, playtime and level' },
 { name: '/session [@user | mc_username]', desc: 'View session history and total playtime' },
 { name: '/whois mc_username', desc: 'Look up which Discord user owns a MC username' },
 { name: '/serverinfo', desc: 'Check if the MC server is online and player count' },
 ],
 },
 {
 category: 'Levels',
 color: 0xf1c40f,
 commands: [
 { name: '/level check [@user]', desc: 'Check your level or another user\'s level' },
 { name: '/level leaderboard', desc: 'Top 10 players by level' },
 { name: '/achievements [@user]', desc: 'View all advancements earned by a player' },
 { name: '/level_reset @user', desc: 'Reset a user\'s level and achievements (admin)' },
 { name: '/level_info', desc: 'Learn how the level system works' },
 { name: '/levelrole set level role', desc: 'Assign a Discord role to a level (admin)' },
 { name: '/levelrole remove level', desc: 'Remove a role from a level (admin)' },
 { name: '/levelrole list', desc: 'Show all level role assignments' },
 ],
 },
 {
 category: 'Setup & Config',
 color: 0x5865f2,
 commands: [
 { name: '/setup run', desc: 'Configure logging channels for your server' },
 { name: '/setup reset', desc: 'Clear setup config to run again' },
 { name: '/user_assign add mc_username', desc: 'Link a MC username to a display name and Discord user' },
 { name: '/user_assign remove mc_username', desc: 'Remove a MC username mapping' },
 { name: '/user_assign list', desc: 'Show all username mappings' },
 ],
 },
];

module.exports = {
 data: new SlashCommandBuilder()
 .setName('help')
 .setDescription('List all available commands')
 .addStringOption(o =>
 o.setName('category')
 .setDescription('Filter by category')
 .setRequired(false)
 .addChoices(
 { name: 'Moderation', value: 'Moderation' },
 { name: 'Minecraft', value: 'Minecraft' },
 { name: 'Levels', value: 'Levels' },
 { name: 'Setup', value: 'Setup & Config' },
 )
 ),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });

 const filter = interaction.options.getString('category');
 const categories = filter ? COMMANDS.filter(c => c.category === filter) : COMMANDS;

 const embeds = categories.map(cat => {
 const rows = cat.commands.map(c => `\`${c.name}\`\n${c.desc}`).join('\n\n');
 return new EmbedBuilder()
 .setTitle(cat.category)
 .setColor(cat.color)
 .setDescription(rows)
 .setTimestamp();
 });

 // Add a header embed if showing all
 if (!filter) {
 const header = new EmbedBuilder()
 .setTitle('Command List')
 .setColor(0x5865f2)
 .setDescription(
 'Here are all available commands.\nUse `/help category:` to filter by category.\n\n' +
 'Most commands also work with the `?` prefix, e.g. `?ban @user reason`.'
 )
 .setTimestamp();
 embeds.unshift(header);
 }

 // Discord allows max 10 embeds per message
 return interaction.editReply({ embeds: embeds.slice(0, 10) });
 },

 async executePrefix(message) {
 const embeds = COMMANDS.map(cat => {
 const rows = cat.commands.map(c => `\`${c.name}\`\n${c.desc}`).join('\n\n');
 return new EmbedBuilder()
 .setTitle(cat.category)
 .setColor(cat.color)
 .setDescription(rows);
 });

 const header = new EmbedBuilder()
 .setTitle('Command List')
 .setColor(0x5865f2)
 .setDescription('All available commands. Most slash commands also work with `?` prefix.');

 return message.reply({ embeds: [header, ...embeds] });
 },
};