const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('unkick')
 .setDescription('Generate a reinvite link for a kicked user')
 .addStringOption(o => o.setName('userid').setDescription('User ID to reinvite').setRequired(true))
 .addStringOption(o => o.setName('reason').setDescription('Reason for reinvite').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const userId = interaction.options.getString('userid');
 const reason = interaction.options.getString('reason') || 'No reason provided';
 const moderator = interaction.user;
 const invite = await interaction.channel.createInvite({ maxUses: 1, unique: true, reason });

 const embed = new EmbedBuilder().setColor(0x57F287).setTitle('Reinvite Generated')
 .addFields(
 { name: 'User ID', value: userId },
 { name: 'Invite Link', value: invite.url },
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
 if (!userId) return message.reply('Please provide a user ID!');

 const invite = await message.channel.createInvite({ maxUses: 1, unique: true, reason });

 const embed = new EmbedBuilder().setColor(0x57F287).setTitle('Reinvite Generated')
 .addFields(
 { name: 'User ID', value: userId },
 { name: 'Invite Link', value: invite.url },
 { name: 'Reason', value: reason },
 { name: 'Moderator', value: `<@${moderator.id}>`, inline: true }
 ).setTimestamp();

 await message.reply({ embeds: [embed] });
 const logChannel = message.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },
};