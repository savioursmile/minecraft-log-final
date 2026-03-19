const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('ban')
 .setDescription('Ban a user')
 .addUserOption(o => o.setName('user').setDescription('User to ban').setRequired(true))
 .addStringOption(o => o.setName('reason').setDescription('Reason for ban').setRequired(true)),

 async execute(interaction) {
 await interaction.deferReply();
 if (await denyIfNoAccess(interaction)) return;

 const target = interaction.options.getMember('user');
 const reason = interaction.options.getString('reason');
 const moderator = interaction.user;
 if (!target) return interaction.editReply({ content: 'Could not find that member!' });

 const dmSent = await target.send({ embeds: [
 new EmbedBuilder().setColor(0xED4245).setTitle('You have been banned!')
 .addFields({ name: 'Reason', value: reason }, { name: 'Moderator', value: `<@${moderator.id}>` })
 .setTimestamp()
 ]}).then(() => true).catch(() => false);

 await target.ban({ reason });

 const embed = new EmbedBuilder().setColor(0xED4245).setTitle('User Banned')
 .setDescription(`<@${target.id}> has been banned!`)
 .addFields(
 { name: 'Reason', value: reason },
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
 const reason = args.slice(1).join(' ') || 'No reason provided';
 const moderator = message.author;
 if (!target) return message.reply('Please mention a user to ban!');

 const dmSent = await target.send({ embeds: [
 new EmbedBuilder().setColor(0xED4245).setTitle('You have been banned!')
 .addFields({ name: 'Reason', value: reason }, { name: 'Moderator', value: `<@${moderator.id}>` })
 .setTimestamp()
 ]}).then(() => true).catch(() => false);

 await target.ban({ reason });

 const embed = new EmbedBuilder().setColor(0xED4245).setTitle('User Banned')
 .setDescription(`<@${target.id}> has been banned!`)
 .addFields(
 { name: 'Reason', value: reason },
 { name: 'Moderator', value: `<@${moderator.id}>`, inline: true },
 { name: 'DM Status', value: dmSent ? 'Sent' : 'Not sent (DMs closed or bot blocked)', inline: true }
 ).setThumbnail(target.user.displayAvatarURL()).setTimestamp();

 await message.reply({ embeds: [embed] });
 const logChannel = message.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },
};