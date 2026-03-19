const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');
const fs = require('fs');
const path = require('path');

const warnPath = path.join(__dirname, '../data/warnings.json');

function loadWarnings() {
 if (!fs.existsSync(warnPath)) fs.writeFileSync(warnPath, '{}');
 return JSON.parse(fs.readFileSync(warnPath));
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('warnings')
 .setDescription('View warnings for a user')
 .addUserOption(o => o.setName('user').setDescription('User to check').setRequired(true)),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const target = interaction.options.getMember('user');
 if (!target) return interaction.editReply({ content: 'Could not find that member!' });

 const warnings = loadWarnings();
 const userWarnings = warnings[target.id] || [];
 if (userWarnings.length === 0)
 return interaction.editReply({ content: `<@${target.id}> has no warnings.` });

 const list = userWarnings.map((w, i) => {
 const date = new Date(w.timestamp).toLocaleDateString();
 return `**#${i + 1}** [${w.type.toUpperCase()}] — ${w.reason}\n> Moderator: <@${w.moderator}> - ${date}`;
 }).join('\n\n');

 const embed = new EmbedBuilder().setColor(0xFEE75C)
 .setTitle(`Warnings for ${target.user.tag}`)
 .setDescription(list)
 .setThumbnail(target.user.displayAvatarURL())
 .setFooter({ text: `Total: ${userWarnings.length}` })
 .setTimestamp();

 await interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 if (await denyIfNoAccess(message)) return;

 const target = message.mentions.members.first();
 if (!target) return message.reply('Please mention a user!');

 const warnings = loadWarnings();
 const userWarnings = warnings[target.id] || [];
 if (userWarnings.length === 0)
 return message.reply(`<@${target.id}> has no warnings.`);

 const list = userWarnings.map((w, i) => {
 const date = new Date(w.timestamp).toLocaleDateString();
 return `**#${i + 1}** [${w.type.toUpperCase()}] — ${w.reason}\n> Moderator: <@${w.moderator}> - ${date}`;
 }).join('\n\n');

 const embed = new EmbedBuilder().setColor(0xFEE75C)
 .setTitle(`Warnings for ${target.user.tag}`)
 .setDescription(list)
 .setThumbnail(target.user.displayAvatarURL())
 .setFooter({ text: `Total: ${userWarnings.length}` })
 .setTimestamp();

 await message.reply({ embeds: [embed] });
 },
};