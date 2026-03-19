const {
 SlashCommandBuilder,
 PermissionFlagsBits,
 EmbedBuilder,
} = require('discord.js');
const fs = require('fs');
const path = require('path');

const { denyIfNoAccess } = require('../../utils/adminCheck');

const ASSIGN_FILE = path.join(__dirname, '../data/user_assign.json');

function load() {
 if (!fs.existsSync(ASSIGN_FILE)) fs.writeFileSync(ASSIGN_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(ASSIGN_FILE, 'utf8')); } catch { return {}; }
}

function save(data) {
 fs.writeFileSync(ASSIGN_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('user_assign')
 .setDescription('Manage Minecraft username to display name mappings')
 .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
 .addSubcommand(sub =>
 sub.setName('add')
 .setDescription('Assign a display name and Discord user to a Minecraft username')
 .addStringOption(opt =>
 opt.setName('minecraft_username').setDescription('Exact Minecraft username (case-insensitive)').setRequired(true)
 )
 .addStringOption(opt =>
 opt.setName('display_name').setDescription('Name to show in logs instead').setRequired(true)
 )
 .addUserOption(opt =>
 opt.setName('discord_user').setDescription('Discord user to link for level tracking').setRequired(false)
 )
 )
 .addSubcommand(sub =>
 sub.setName('remove')
 .setDescription('Remove a Minecraft username mapping')
 .addStringOption(opt =>
 opt.setName('minecraft_username').setDescription('Minecraft username to remove').setRequired(true)
 )
 )
 .addSubcommand(sub =>
 sub.setName('list').setDescription('Show all current username mappings')
 ),

 async execute(interaction) {
 if (await denyIfNoAccess(interaction)) return;

 const sub = interaction.options.getSubcommand();
 const guildId = interaction.guildId;
 const data = load();
 if (!data[guildId]) data[guildId] = {};

 if (sub === 'add') {
 const mcName = interaction.options.getString('minecraft_username').trim();
 const displayName = interaction.options.getString('display_name').trim();
 const discordUser = interaction.options.getUser('discord_user');
 const key = mcName.toLowerCase();
 const isUpdate = !!data[guildId][key];

 data[guildId][key] = { displayName, discordUserId: discordUser?.id ?? null };
 save(data);

 const embed = new EmbedBuilder()
 .setTitle(isUpdate ? 'Mapping Updated' : 'Mapping Added')
 .setColor(0x5865f2)
 .addFields(
 { name: 'Minecraft Username', value: mcName, inline: true },
 { name: 'Display Name', value: displayName, inline: true },
 { name: 'Discord User', value: discordUser ? `<@${discordUser.id}>` : 'Not linked', inline: true },
 )
 .setTimestamp();

 return interaction.reply({ embeds: [embed], ephemeral: true });
 }

 if (sub === 'remove') {
 const mcName = interaction.options.getString('minecraft_username').trim();
 const key = mcName.toLowerCase();

 if (!data[guildId][key])
 return interaction.reply({ content: `No mapping found for \`${mcName}\`.`, ephemeral: true });

 const old = data[guildId][key];
 delete data[guildId][key];
 save(data);

 const embed = new EmbedBuilder()
 .setTitle('Mapping Removed').setColor(0xe74c3c)
 .addFields(
 { name: 'Minecraft Username', value: mcName, inline: true },
 { name: 'Was Mapped To', value: old.displayName, inline: true },
 )
 .setTimestamp();

 return interaction.reply({ embeds: [embed], ephemeral: true });
 }

 if (sub === 'list') {
 const entries = Object.entries(data[guildId] || {});
 if (entries.length === 0)
 return interaction.reply({ content: 'No mappings yet. Use `/user_assign add` to add one.', ephemeral: true });

 const rows = entries.map(([mc, d]) => {
 const discord = d.discordUserId ? `<@${d.discordUserId}>` : 'Not linked';
 return `\`${mc}\` → ${d.displayName} (${discord})`;
 }).join('\n');

 const embed = new EmbedBuilder()
 .setTitle('Username Mappings').setColor(0x5865f2)
 .setDescription(rows)
 .setFooter({ text: `${entries.length} mapping(s)` })
 .setTimestamp();

 return interaction.reply({ embeds: [embed], ephemeral: true });
 }
 },

 resolveDisplayName(guildId, mcUsername) {
 const data = load();
 return data[guildId]?.[mcUsername.toLowerCase()]?.displayName ?? mcUsername;
 },

 resolveDiscordId(guildId, mcUsername) {
 const data = load();
 return data[guildId]?.[mcUsername.toLowerCase()]?.discordUserId ?? null;
 },
};