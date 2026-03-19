const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getUserLevel } = require('../../utils/levels');
const { resolveDisplayName } = require('../setup/user_assign');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('achievements')
 .setDescription('View all advancements earned by a player')
 .addUserOption(o => o.setName('user').setDescription('Discord user to check (defaults to you)').setRequired(false)),

 async execute(interaction) {
 await interaction.deferReply();
 const guildId = interaction.guildId;
 const target = interaction.options.getUser('user') || interaction.user;
 const levelData = getUserLevel(guildId, target.id);

 if (!levelData.mcUsername) {
 return interaction.editReply({ content: `<@${target.id}> has no linked Minecraft account. Use \`/user_assign add\` to link one.` });
 }

 const achievements = levelData.achievements || [];
 if (achievements.length === 0) {
 return interaction.editReply({ content: `**${levelData.mcUsername}** has not earned any advancements yet.` });
 }

 const display = resolveDisplayName(guildId, levelData.mcUsername);

 // Paginate — show last 20
 const shown = achievements.slice(-20).reverse();
 const rows = shown.map((a, i) => {
 const date = `<t:${Math.floor(new Date(a.time).getTime() / 1000)}:d>`;
 return `**${i + 1}.** ${a.name} — ${date}`;
 }).join('\n');

 const embed = new EmbedBuilder()
 .setTitle(`Advancements — ${display}`)
 .setColor(0xf1c40f)
 .setDescription(rows)
 .addFields(
 { name: 'Total Advancements', value: `${achievements.length}`, inline: true },
 { name: 'Current Level', value: `${levelData.level}`, inline: true },
 )
 .setFooter({ text: 'Showing last 20 advancements' })
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 const guildId = message.guild.id;
 const target = message.mentions.users.first() || message.author;
 const levelData = getUserLevel(guildId, target.id);

 if (!levelData.mcUsername) return message.reply(`<@${target.id}> has no linked Minecraft account.`);

 const achievements = levelData.achievements || [];
 if (achievements.length === 0) return message.reply(`**${levelData.mcUsername}** has no advancements yet.`);

 const display = resolveDisplayName(guildId, levelData.mcUsername);
 const shown = achievements.slice(-20).reverse();
 const rows = shown.map((a, i) => {
 const date = new Date(a.time).toLocaleDateString();
 return `**${i + 1}.** ${a.name} — ${date}`;
 }).join('\n');

 const embed = new EmbedBuilder()
 .setTitle(`Advancements — ${display}`)
 .setColor(0xf1c40f)
 .setDescription(rows)
 .addFields(
 { name: 'Total', value: `${achievements.length}`, inline: true },
 { name: 'Level', value: `${levelData.level}`, inline: true },
 )
 .setFooter({ text: 'Showing last 20 advancements' })
 .setTimestamp();

 return message.reply({ embeds: [embed] });
 },
};