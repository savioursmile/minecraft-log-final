const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');
const { setLevelRole, removeLevelRole, getLevelRoles } = require('../../utils/levelRoles');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('levelrole')
 .setDescription('Configure roles to assign when players reach a level')
 .addSubcommand(sub =>
 sub.setName('set')
 .setDescription('Assign a role to a level')
 .addIntegerOption(o => o.setName('level').setDescription('Level number').setRequired(true))
 .addRoleOption(o => o.setName('role').setDescription('Role to assign').setRequired(true))
 )
 .addSubcommand(sub =>
 sub.setName('remove')
 .setDescription('Remove a role from a level')
 .addIntegerOption(o => o.setName('level').setDescription('Level number').setRequired(true))
 )
 .addSubcommand(sub =>
 sub.setName('list')
 .setDescription('Show all level role assignments')
 ),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const guildId = interaction.guildId;
 const sub = interaction.options.getSubcommand();

 if (sub === 'set') {
 const level = interaction.options.getInteger('level');
 const role = interaction.options.getRole('role');
 setLevelRole(guildId, level, role.id);

 const embed = new EmbedBuilder()
 .setTitle('Level Role Set')
 .setColor(0x57f287)
 .addFields(
 { name: 'Level', value: `${level}`, inline: true },
 { name: 'Role', value: `${role}`, inline: true },
 )
 .setDescription('Players who reach this level will automatically receive this role.')
 .setTimestamp();
 return interaction.editReply({ embeds: [embed] });
 }

 if (sub === 'remove') {
 const level = interaction.options.getInteger('level');
 const removed = removeLevelRole(guildId, level);
 return interaction.editReply({
 content: removed ? `Role removed from Level ${level}.` : `No role was set for Level ${level}.`
 });
 }

 if (sub === 'list') {
 const roles = getLevelRoles(guildId);
 const entries = Object.entries(roles);
 if (entries.length === 0) return interaction.editReply({ content: 'No level roles configured yet. Use `/levelrole set` to add one.' });

 const rows = entries
 .sort(([a], [b]) => parseInt(a) - parseInt(b))
 .map(([level, roleId]) => `Level **${level}** → <@&${roleId}>`)
 .join('\n');

 const embed = new EmbedBuilder()
 .setTitle('Level Roles')
 .setColor(0x5865f2)
 .setDescription(rows)
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 }
 },
};