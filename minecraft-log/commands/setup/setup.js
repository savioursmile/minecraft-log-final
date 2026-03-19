const {
 SlashCommandBuilder,
 PermissionFlagsBits,
 EmbedBuilder,
 ChannelType,
 ActionRowBuilder,
 ChannelSelectMenuBuilder,
} = require('discord.js');

const { denyIfNoAccess } = require('../../utils/adminCheck');
const fs = require('fs');
const path = require('path');

// ─── Persistent config ────────────────────────────────────────────────────────
const CONFIG_FILE = path.join(__dirname, '..', 'data', 'serverConfig.json');

function loadConfig() {
 try {
 if (fs.existsSync(CONFIG_FILE)) {
 return new Map(Object.entries(JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))));
 }
 } catch (err) {
 console.error('[SETUP] Failed to load config:', err.message);
 }
 return new Map();
}

function saveConfig(map) {
 try {
 const dir = path.dirname(CONFIG_FILE);
 if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
 fs.writeFileSync(CONFIG_FILE, JSON.stringify(Object.fromEntries(map), null, 2));
 } catch (err) {
 console.error('[SETUP] Failed to save config:', err.message);
 }
}

// Load from disk on startup — survives restarts
const serverConfig = loadConfig();

// ─────────────────────────────────────────────────────────────────────────────

const REQUIRED_KEYS = [
 'killLogChannelId',
 'joinLeaveChannelId',
 'chatLogChannelId',
 'advancementLogChannelId',
 'errorLogChannelId',
 'levelUpChannelId',
];

module.exports = {
 data: new SlashCommandBuilder()
 .setName('setup')
 .setDescription('Configure logging channels for your server')
 .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
 .addSubcommand(sub =>
 sub.setName('run').setDescription('Run the initial server setup')
 )
 .addSubcommand(sub =>
 sub.setName('reset').setDescription('Clear the current config so setup can be run again')
 ),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });

 if (await denyIfNoAccess(interaction)) return;

 const guildId = interaction.guildId;
 const sub = interaction.options.getSubcommand();

 // ── RESET ─────────────────────────────────────────────────────────────
 if (sub === 'reset') {
 serverConfig.delete(guildId);
 saveConfig(serverConfig);
 const resetEmbed = new EmbedBuilder()
 .setTitle('Config Reset')
 .setDescription('Server config has been cleared. You can now run `/setup run` again.')
 .setColor(0xfee75c)
 .setTimestamp();
 return interaction.editReply({ embeds: [resetEmbed] });
 }

 // ── RUN: Guard against running twice ──────────────────────────────────
 const existingConfig = serverConfig.get(guildId);
 if (existingConfig && REQUIRED_KEYS.every(k => existingConfig[k])) {
 const alreadyEmbed = new EmbedBuilder()
 .setTitle('Already Configured')
 .setDescription(
 'This server has already been set up.\n\n' +
 'Use `/setup reset` to clear the config if you want to change channels.'
 )
 .setColor(0xed4245)
 .setTimestamp();
 return interaction.editReply({ embeds: [alreadyEmbed] });
 }

 // ── Labels and keys map ────────────────────────────────────────────────
 const labels = {
 setup_kill_channel: 'Kill log channel',
 setup_joinleave_channel: 'Join/leave log channel',
 setup_chat_channel: 'Chat log channel',
 setup_advancement_channel: 'Advancement log channel',
 setup_error_channel: 'Error log channel',
 setup_levelup_channel: 'Level up channel',
 };

 const keys = {
 setup_kill_channel: 'killLogChannelId',
 setup_joinleave_channel: 'joinLeaveChannelId',
 setup_chat_channel: 'chatLogChannelId',
 setup_advancement_channel: 'advancementLogChannelId',
 setup_error_channel: 'errorLogChannelId',
 setup_levelup_channel: 'levelUpChannelId',
 };

 // ── Page 1: first 5 dropdowns ──────────────────────────────────────────
 const page1Embed = new EmbedBuilder()
 .setTitle('Server Setup — Page 1 of 2')
 .setDescription(
 '**Kill Logs** — logs PvP kills from Minecraft\n' +
 '**Join/Leave Logs** — logs when members join or leave\n' +
 '**Chat Logs** — logs what players say in game\n' +
 '**Advancement Logs** — logs when players unlock advancements\n' +
 '**Error Logs** — logs bot errors and connection issues\n\n' +
 'Select a channel for each below.'
 )
 .setColor(0x5865f2)
 .setFooter({ text: 'Step 1 of 2 — More options on the next page' })
 .setTimestamp();

 await interaction.editReply({
 embeds: [page1Embed],
 components: [
 new ActionRowBuilder().addComponents(
 new ChannelSelectMenuBuilder().setCustomId('setup_kill_channel')
 .setPlaceholder('Select kill log channel').addChannelTypes(ChannelType.GuildText)
 ),
 new ActionRowBuilder().addComponents(
 new ChannelSelectMenuBuilder().setCustomId('setup_joinleave_channel')
 .setPlaceholder('Select join/leave log channel').addChannelTypes(ChannelType.GuildText)
 ),
 new ActionRowBuilder().addComponents(
 new ChannelSelectMenuBuilder().setCustomId('setup_chat_channel')
 .setPlaceholder('Select chat log channel').addChannelTypes(ChannelType.GuildText)
 ),
 new ActionRowBuilder().addComponents(
 new ChannelSelectMenuBuilder().setCustomId('setup_advancement_channel')
 .setPlaceholder('Select advancement log channel').addChannelTypes(ChannelType.GuildText)
 ),
 new ActionRowBuilder().addComponents(
 new ChannelSelectMenuBuilder().setCustomId('setup_error_channel')
 .setPlaceholder('Select error log channel').addChannelTypes(ChannelType.GuildText)
 ),
 ],
 });

 // ── Page 2: level up dropdown (sent as follow-up) ─────────────────────
 const page2Embed = new EmbedBuilder()
 .setTitle('Server Setup — Page 2 of 2')
 .setDescription(
 '**Level Up Logs** — announces when a player levels up from earning advancements\n\n' +
 'Select a channel below.'
 )
 .setColor(0x5865f2)
 .setFooter({ text: 'Step 2 of 2 — Select the remaining channel' })
 .setTimestamp();

 await interaction.followUp({
 embeds: [page2Embed],
 components: [
 new ActionRowBuilder().addComponents(
 new ChannelSelectMenuBuilder().setCustomId('setup_levelup_channel')
 .setPlaceholder('Select level up channel').addChannelTypes(ChannelType.GuildText)
 ),
 ],
 ephemeral: true,
 });

 // ── Collect all selections ─────────────────────────────────────────────
 const config = serverConfig.get(guildId) || {};

 const collector = interaction.channel.createMessageComponentCollector({
 filter: (i) => i.user.id === interaction.user.id,
 time: 180_000,
 });

 collector.on('collect', async (i) => {
 const channelId = i.values[0];
 const channel = interaction.guild.channels.cache.get(channelId);

 if (keys[i.customId]) {
 config[keys[i.customId]] = channelId;
 serverConfig.set(guildId, config);
 saveConfig(serverConfig); // ← persist immediately on every selection
 await i.reply({
 content: `${labels[i.customId]} set to ${channel}`,
 ephemeral: true,
 });
 }

 if (REQUIRED_KEYS.every(k => config[k])) {
 collector.stop('complete');
 }
 });

 collector.on('end', async (_, reason) => {
 const fc = serverConfig.get(guildId) || {};

 if (reason === 'complete') {
 const doneEmbed = new EmbedBuilder()
 .setTitle('Setup Complete')
 .setDescription('All logging channels have been configured successfully!')
 .setColor(0x57f287)
 .addFields(
 { name: 'Kill Logs', value: `<#${fc.killLogChannelId}>`, inline: true },
 { name: 'Join/Leave Logs', value: `<#${fc.joinLeaveChannelId}>`, inline: true },
 { name: 'Chat Logs', value: `<#${fc.chatLogChannelId}>`, inline: true },
 { name: 'Advancement Logs', value: `<#${fc.advancementLogChannelId}>`, inline: true },
 { name: 'Error Logs', value: `<#${fc.errorLogChannelId}>`, inline: true },
 { name: 'Level Up Logs', value: `<#${fc.levelUpChannelId}>`, inline: true },
 )
 .setTimestamp();

 await interaction.followUp({ embeds: [doneEmbed], ephemeral: true });
 } else if (reason === 'time') {
 await interaction.followUp({
 content: 'Setup timed out. Run `/setup run` again to configure.',
 ephemeral: true,
 });
 }
 });
 },

 // Expose config so other files can read it
 getConfig(guildId) {
 return serverConfig.get(guildId) || {};
 },
};