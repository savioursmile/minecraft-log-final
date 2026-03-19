'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');
const fs = require('fs');
const path = require('path');

const NOTES_FILE = path.join(__dirname, '../../data/notes.json');

function loadNotes() {
 if (!fs.existsSync(NOTES_FILE)) fs.writeFileSync(NOTES_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(NOTES_FILE, 'utf8')); } catch { return {}; }
}

function saveNotes(data) {
 fs.writeFileSync(NOTES_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('note')
 .setDescription('Add or view private mod notes on a user')
 .addSubcommand(sub => sub
 .setName('add')
 .setDescription('Add a note to a user')
 .addUserOption(o => o.setName('user').setDescription('User to note').setRequired(true))
 .addStringOption(o => o.setName('text').setDescription('Note content').setRequired(true)))
 .addSubcommand(sub => sub
 .setName('view')
 .setDescription('View notes for a user')
 .addUserOption(o => o.setName('user').setDescription('User to check').setRequired(true)))
 .addSubcommand(sub => sub
 .setName('clear')
 .setDescription('Clear all notes for a user')
 .addUserOption(o => o.setName('user').setDescription('User to clear').setRequired(true))),

 async execute(interaction) {
 await interaction.deferReply({ ephemeral: true });
 if (await denyIfNoAccess(interaction)) return;

 const sub = interaction.options.getSubcommand();
 const target = interaction.options.getUser('user');
 const notes = loadNotes();
 const key = `${interaction.guildId}:${target.id}`;

 if (sub === 'add') {
 const text = interaction.options.getString('text');
 if (!notes[key]) notes[key] = [];
 notes[key].push({
 text,
 mod: interaction.user.tag,
 modId: interaction.user.id,
 timestamp: new Date().toISOString(),
 });
 saveNotes(notes);
 return interaction.editReply({ content: `Note added for **${target.username}**.` });
 }

 if (sub === 'view') {
 const userNotes = notes[key] ?? [];
 if (userNotes.length === 0) {
 return interaction.editReply({ content: `No notes on **${target.username}**.` });
 }
 const embed = new EmbedBuilder()
 .setTitle(`Mod Notes — ${target.username}`)
 .setColor(0xfee75c)
 .setThumbnail(target.displayAvatarURL())
 .setDescription(userNotes.map((n, i) =>
 `**${i + 1}.** ${n.text}\n*Added by ${n.mod} — <t:${Math.floor(new Date(n.timestamp).getTime() / 1000)}:R>*`
 ).join('\n\n'))
 .setTimestamp();
 return interaction.editReply({ embeds: [embed] });
 }

 if (sub === 'clear') {
 delete notes[key];
 saveNotes(notes);
 return interaction.editReply({ content: `All notes cleared for **${target.username}**.` });
 }
 },
};