const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');
const fs = require('fs');
const path = require('path');

const warnPath = path.join(__dirname, '../data/warnings.json');

function loadWarnings() {
 if (!fs.existsSync(warnPath)) fs.writeFileSync(warnPath, '{}');
 return JSON.parse(fs.readFileSync(warnPath));
}
function saveWarnings(data) {
 fs.writeFileSync(warnPath, JSON.stringify(data, null, 2));
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('mute')
 .setDescription('Timeout a user')
 .addUserOption(o => o.setName('user').setDescription('User to mute').setRequired(true))
 .addStringOption(o => o.setName('reason').setDescription('Reason for mute').setRequired(true))
 .addIntegerOption(o => o.setName('minutes').setDescription('Duration in minutes').setRequired(false))
 .addIntegerOption(o => o.setName('hours').setDescription('Duration in hours').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply();
 if (await denyIfNoAccess(interaction)) return;

 const target = interaction.options.getMember('user');
 const reason = interaction.options.getString('reason');
 const minutes = interaction.options.getInteger('minutes') || 0;
 const hours = interaction.options.getInteger('hours') || 0;
 const moderator = interaction.user;

 if (!target) return interaction.editReply({ content: 'Could not find that member!' });

 const totalMs = minutes * 60 * 1000 + hours * 60 * 60 * 1000;
 if (totalMs === 0) return interaction.editReply({ content: 'Please provide a duration in minutes or hours!' });

 await target.timeout(totalMs, reason);

 const duration = `${hours > 0 ? `${hours}h ` : ''}${minutes > 0 ? `${minutes}m` : ''}`.trim();

 const warnings = loadWarnings();
 if (!warnings[target.id]) warnings[target.id] = [];
 warnings[target.id].push({ type: 'mute', reason, duration, moderator: moderator.id, timestamp: new Date().toISOString() });
 saveWarnings(warnings);

 const dmSent = await target.send({ embeds: [
 new EmbedBuilder().setColor(0xED4245).setTitle('You have been muted!')
 .addFields(
 { name: 'Reason', value: reason },
 { name: 'Duration', value: duration },
 { name: 'Moderator', value: `<@${moderator.id}>` }
 ).setTimestamp()
 ]}).then(() => true).catch(() => false);

 const embed = new EmbedBuilder().setColor(0xED4245).setTitle('User Muted')
 .setDescription(`<@${target.id}> has been muted!`)
 .addFields(
 { name: 'Reason', value: reason },
 { name: 'Duration', value: duration, inline: true },
 { name: 'Moderator', value: `<@${moderator.id}>`, inline: true },
 { name: 'DM Status', value: dmSent ? 'Sent' : 'Not sent (DMs closed or bot blocked)', inline: true }
 ).setThumbnail(target.user.displayAvatarURL()).setTimestamp();

 await interaction.editReply({ embeds: [embed] });
 const logChannel = interaction.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const target = message.mentions.members.first();
 const minutes = parseInt(args[1]) || 0;
 const hours = parseInt(args[2]) || 0;
 const reason = args.slice(3).join(' ') || 'No reason provided';
 const moderator = message.author;

 if (!target) return message.reply('Please mention a user to mute!');

 const totalMs = minutes * 60 * 1000 + hours * 60 * 60 * 1000;
 if (totalMs === 0) return message.reply('Please provide a duration! Usage: `?mute @user minutes hours reason`');

 await target.timeout(totalMs, reason);

 const duration = `${hours > 0 ? `${hours}h ` : ''}${minutes > 0 ? `${minutes}m` : ''}`.trim();

 const warnings = loadWarnings();
 if (!warnings[target.id]) warnings[target.id] = [];
 warnings[target.id].push({ type: 'mute', reason, duration, moderator: moderator.id, timestamp: new Date().toISOString() });
 saveWarnings(warnings);

 const dmSent = await target.send({ embeds: [
 new EmbedBuilder().setColor(0xED4245).setTitle('You have been muted!')
 .addFields(
 { name: 'Reason', value: reason },
 { name: 'Duration', value: duration },
 { name: 'Moderator', value: `<@${moderator.id}>` }
 ).setTimestamp()
 ]}).then(() => true).catch(() => false);

 const embed = new EmbedBuilder().setColor(0xED4245).setTitle('User Muted')
 .setDescription(`<@${target.id}> has been muted!`)
 .addFields(
 { name: 'Reason', value: reason },
 { name: 'Duration', value: duration, inline: true },
 { name: 'Moderator', value: `<@${moderator.id}>`, inline: true },
 { name: 'DM Status', value: dmSent ? 'Sent' : 'Not sent (DMs closed or bot blocked)', inline: true }
 ).setThumbnail(target.user.displayAvatarURL()).setTimestamp();

 await message.reply({ embeds: [embed] });
 const logChannel = message.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },
};