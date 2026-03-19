const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('unban')
 .setDescription('Unban a user by ID')
 .addStringOption(o => o.setName('userid').setDescription('User ID to unban').setRequired(true))
 .addStringOption(o => o.setName('reason').setDescription('Reason for unban').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply();
 if (await denyIfNoAccess(interaction)) return;

 const userId = interaction.options.getString('userid');
 const reason = interaction.options.getString('reason') || 'No reason provided';
 const moderator = interaction.user;

 await interaction.guild.members.unban(userId, reason).catch(() => {
 return interaction.editReply({ content: 'Could not unban that user. Are they banned?' });
 });

 const embed = new EmbedBuilder().setColor(0x57F287).setTitle('User Unbanned')
 .addFields(
 { name: 'User ID', value: userId },
 { name: 'Reason', value: reason },
 { name: 'Moderator', value: `<@${moderator.id}>`, inline: true }
 ).setTimestamp();

 await interaction.editReply({ embeds: [embed] });
 const logChannel = interaction.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const userId = args[0];
 const reason = args.slice(1).join(' ') || 'No reason provided';
 const moderator = message.author;
 if (!userId) return message.reply('Please provide a user ID to unban!');

 await message.guild.members.unban(userId, reason).catch(() => {
 return message.reply('Could not unban that user. Are they banned?');
 });

 const embed = new EmbedBuilder().setColor(0x57F287).setTitle('User Unbanned')
 .addFields(
 { name: 'User ID', value: userId },
 { name: 'Reason', value: reason },
 { name: 'Moderator', value: `<@${moderator.id}>`, inline: true }
 ).setTimestamp();

 await message.reply({ embeds: [embed] });
 const logChannel = message.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },
};