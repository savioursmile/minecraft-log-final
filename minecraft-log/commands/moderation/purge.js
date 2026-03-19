'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('purge')
 .setDescription('Bulk delete messages from this channel')
 .addIntegerOption(o => o.setName('amount').setDescription('Number of messages to delete (1–100)').setRequired(true).setMinValue(1).setMaxValue(100))
 .addUserOption(o => o.setName('user').setDescription('Only delete messages from this user').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const amount = interaction.options.getInteger('amount');
 const targetUser = interaction.options.getUser('user');
 const channel = interaction.channel;

 let messages = await channel.messages.fetch({ limit: 100 });

 // Filter by user if specified
 if (targetUser) messages = messages.filter(m => m.author.id === targetUser.id);

 // Discord won't bulk delete messages older than 14 days
 const twoWeeksAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
 const deletable = [...messages.values()]
 .filter(m => m.createdTimestamp > twoWeeksAgo)
 .slice(0, amount);

 if (deletable.length === 0) {
 return interaction.editReply({ content: 'No deletable messages found (messages older than 14 days cannot be bulk deleted).' });
 }

 await channel.bulkDelete(deletable, true);

 const who = targetUser ? ` from ${targetUser.displayName}` : '';
 await interaction.editReply({ content: `Deleted ${deletable.length} message${deletable.length !== 1 ? 's' : ''}${who}.` });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const amount = parseInt(args[0]);
 if (isNaN(amount) || amount < 1 || amount > 100) {
 return message.reply('Usage: `?purge <1-100>`');
 }

 const twoWeeksAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
 const fetched = await message.channel.messages.fetch({ limit: amount + 1 });
 const deletable = [...fetched.values()].filter(m => m.createdTimestamp > twoWeeksAgo);

 await message.channel.bulkDelete(deletable, true);
 const confirm = await message.channel.send(`Deleted ${deletable.length} messages.`);
 setTimeout(() => confirm.delete().catch(() => {}), 4000);
 },
};