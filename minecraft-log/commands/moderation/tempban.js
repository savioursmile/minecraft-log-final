const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');
const { getModHistory } = require('../../utils/modlog');

const ACTION_ICONS = {
 ban: '', kick: '', mute: '', warn: '',
 tempban: '', unban: '', unmute: '', unwarn: '',
};

module.exports = {
 data: new SlashCommandBuilder()
 .setName('history')
 .setDescription('View all mod actions taken against a user')
 .addUserOption(o => o.setName('user').setDescription('User to check').setRequired(true)),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const target = interaction.options.getUser('user');
 const history = getModHistory(interaction.guildId, target.id);

 if (history.length === 0)
 return interaction.editReply({ content: `No mod actions recorded for <@${target.id}>.` });

 const rows = history.slice(-20).reverse().map((entry, i) => {
 const icon = ACTION_ICONS[entry.type] ?? '';
 const date = `<t:${Math.floor(new Date(entry.timestamp).getTime() / 1000)}:d>`;
 const extra = entry.duration ? ` (${entry.duration})` : '';
 return `**#${i + 1}** ${icon} \`${entry.type.toUpperCase()}${extra}\` by <@${entry.moderator}> — ${date}\n> ${entry.reason}`;
 }).join('\n\n');

 const embed = new EmbedBuilder()
 .setTitle(`Mod History — ${target.username}`)
 .setColor(0xe74c3c)
 .setThumbnail(target.displayAvatarURL())
 .setDescription(rows)
 .setFooter({ text: `${history.length} total action(s) — showing last 20` })
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const target = message.mentions.users.first();
 if (!target) return message.reply('Please mention a user.');

 const history = getModHistory(message.guild.id, target.id);
 if (history.length === 0)
 return message.reply(`No mod actions recorded for <@${target.id}>.`);

 const rows = history.slice(-20).reverse().map((entry, i) => {
 const extra = entry.duration ? ` (${entry.duration})` : '';
 const date = new Date(entry.timestamp).toLocaleDateString();
 return `**#${i + 1}** \`${entry.type.toUpperCase()}${extra}\` by <@${entry.moderator}> — ${date}\n> ${entry.reason}`;
 }).join('\n\n');

 const embed = new EmbedBuilder()
 .setTitle(`Mod History — ${target.username}`)
 .setColor(0xe74c3c)
 .setThumbnail(target.displayAvatarURL())
 .setDescription(rows)
 .setFooter({ text: `${history.length} total action(s)` })
 .setTimestamp();

 return message.reply({ embeds: [embed] });
 },
};