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
 .setName('unwarn')
 .setDescription('Remove a warning from a user')
 .addUserOption(o => o.setName('user').setDescription('User to unwarn').setRequired(true))
 .addIntegerOption(o => o.setName('index').setDescription('Warning number to remove').setRequired(true)),

 async execute(interaction) {
 await interaction.deferReply();
 if (await denyIfNoAccess(interaction)) return;

 const target = interaction.options.getMember('user');
 const index = interaction.options.getInteger('index') - 1;
 const moderator = interaction.user;
 if (!target) return interaction.editReply({ content: 'Could not find that member!' });

 const warnings = loadWarnings();
 if (!warnings[target.id] || warnings[target.id].length === 0)
 return interaction.editReply({ content: 'This user has no warnings!' });
 if (index < 0 || index >= warnings[target.id].length)
 return interaction.editReply({ content: 'Invalid warning number!' });

 const removed = warnings[target.id].splice(index, 1)[0];
 saveWarnings(warnings);

 const embed = new EmbedBuilder().setColor(0x57F287).setTitle('Warning Removed')
 .setDescription(`Warning #${index + 1} removed from <@${target.id}>`)
 .addFields(
 { name: 'Removed Reason', value: removed.reason },
 { name: 'Moderator', value: `<@${moderator.id}>` }
 ).setTimestamp();

 await interaction.editReply({ embeds: [embed] });
 const logChannel = interaction.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const target = message.mentions.members.first();
 const index = parseInt(args[1]) - 1;
 const moderator = message.author;
 if (!target) return message.reply('Please mention a user!');
 if (isNaN(index)) return message.reply('Please provide a warning number! Usage: `?unwarn @user number`');

 const warnings = loadWarnings();
 if (!warnings[target.id] || warnings[target.id].length === 0)
 return message.reply('This user has no warnings!');
 if (index < 0 || index >= warnings[target.id].length)
 return message.reply('Invalid warning number!');

 const removed = warnings[target.id].splice(index, 1)[0];
 saveWarnings(warnings);

 const embed = new EmbedBuilder().setColor(0x57F287).setTitle('Warning Removed')
 .setDescription(`Warning #${index + 1} removed from <@${target.id}>`)
 .addFields(
 { name: 'Removed Reason', value: removed.reason },
 { name: 'Moderator', value: `<@${moderator.id}>` }
 ).setTimestamp();

 await message.reply({ embeds: [embed] });
 const logChannel = message.guild.channels.cache.get(process.env.LOG_CHANNEL);
 if (logChannel) await logChannel.send({ embeds: [embed] });
 },
};