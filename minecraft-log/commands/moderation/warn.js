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
 .setName('warn')
 .setDescription('Warn a user')
 .addUserOption(o => o.setName('user').setDescription('User to warn').setRequired(true))
 .addStringOption(o => o.setName('reason').setDescription('Reason for warning').setRequired(true)),

 async execute(interaction) {
 await interaction.deferReply();
 if (await denyIfNoAccess(interaction)) return;

 const target = interaction.options.getMember('user');
 const reason = interaction.options.getString('reason');
 const moderator = interaction.user;
 if (!target) return interaction.editReply({ content: 'Could not find that member!' });

 const warnings = loadWarnings();
 if (!warnings[target.id]) warnings[target.id] = [];
 warnings[target.id].push({ type: 'warn', reason, moderator: moderator.id, timestamp: new Date().toISOString() });
 saveWarnings(warnings);

 const dmSent = await target.send({ embeds: [
 new EmbedBuilder().setColor(0xFEE75C).setTitle('You have been warned!')
 .addFields({ name: 'Reason', value: reason }, { name: 'Moderator', value: `<@${moderator.id}>` })
 .setTimestamp()
 ]}).then(() => true).catch(() => false);

 const embed = new EmbedBuilder().setColor(0xFEE75C).setTitle('User Warned')
 .setDescription(`<@${target.id}> has been warned!`)
 .addFields(
 { name: 'Reason', value: reason },
 { name: 'Moderator', value: `<@${moderator.id}>`, inline: true },
 { name: 'DM Status', value: dmSent ? 'Sent' : 'Not sent (DMs closed or bot blocked)', inline: true },
 { name: 'Total Warnings', value: `${warnings[target.id].length}`, inline: true }
 ).setThumbnail(target.user.displayAvatarURL()).setTimestamp();

 await interaction.editReply({ embeds: [embed] });
 const logChannel = interaction.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const target = message.mentions.members.first();
 const reason = args.slice(1).join(' ') || 'No reason provided';
 const moderator = message.author;
 if (!target) return message.reply('Please mention a user to warn!');

 const warnings = loadWarnings();
 if (!warnings[target.id]) warnings[target.id] = [];
 warnings[target.id].push({ type: 'warn', reason, moderator: moderator.id, timestamp: new Date().toISOString() });
 saveWarnings(warnings);

 const dmSent = await target.send({ embeds: [
 new EmbedBuilder().setColor(0xFEE75C).setTitle('You have been warned!')
 .addFields({ name: 'Reason', value: reason }, { name: 'Moderator', value: `<@${moderator.id}>` })
 .setTimestamp()
 ]}).then(() => true).catch(() => false);

 const embed = new EmbedBuilder().setColor(0xFEE75C).setTitle('User Warned')
 .setDescription(`<@${target.id}> has been warned!`)
 .addFields(
 { name: 'Reason', value: reason },
 { name: 'Moderator', value: `<@${moderator.id}>`, inline: true },
 { name: 'DM Status', value: dmSent ? 'Sent' : 'Not sent (DMs closed or bot blocked)', inline: true },
 { name: 'Total Warnings', value: `${warnings[target.id].length}`, inline: true }
 ).setThumbnail(target.user.displayAvatarURL()).setTimestamp();

 await message.reply({ embeds: [embed] });
 const logChannel = message.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },
};