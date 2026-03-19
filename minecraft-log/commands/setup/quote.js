'use strict';

const { SlashCommandBuilder, EmbedBuilder, ContextMenuCommandBuilder, ApplicationCommandType } = require('discord.js');
const fs = require('fs');
const path = require('path');

const QUOTES_FILE = path.join(__dirname, '../../data/quotes.json');

function load() {
 if (!fs.existsSync(QUOTES_FILE)) fs.writeFileSync(QUOTES_FILE, '{}');
 try { return JSON.parse(fs.readFileSync(QUOTES_FILE, 'utf8')); } catch { return {}; }
}

function save(data) { fs.writeFileSync(QUOTES_FILE, JSON.stringify(data, null, 2)); }

module.exports = {
 data: new SlashCommandBuilder()
 .setName('quote')
 .setDescription('Save and recall funny server quotes')
 .addSubcommand(sub => sub
 .setName('add')
 .setDescription('Save a quote')
 .addStringOption(o => o.setName('text').setDescription('The quote').setRequired(true))
 .addStringOption(o => o.setName('author').setDescription('Who said it (default: anonymous)').setRequired(false)))
 .addSubcommand(sub => sub
 .setName('random')
 .setDescription('Get a random saved quote'))
 .addSubcommand(sub => sub
 .setName('list')
 .setDescription('Show the last 10 saved quotes'))
 .addSubcommand(sub => sub
 .setName('delete')
 .setDescription('Delete a quote by number')
 .addIntegerOption(o => o.setName('number').setDescription('Quote number from /quote list').setRequired(true))),

 async execute(interaction) {
 const sub = interaction.options.getSubcommand();
 const data = load();
 const guildId = interaction.guildId;
 if (!data[guildId]) data[guildId] = [];

 if (sub === 'add') {
 const text = interaction.options.getString('text');
 const author = interaction.options.getString('author') ?? 'Anonymous';
 data[guildId].push({
 text,
 author,
 addedBy: interaction.user.tag,
 timestamp: new Date().toISOString(),
 });
 save(data);
 return interaction.reply({ ephemeral: true, content: `Quote saved! You now have **${data[guildId].length}** quote${data[guildId].length !== 1 ? 's' : ''}.` });
 }

 if (sub === 'random') {
 const quotes = data[guildId];
 if (!quotes?.length) return interaction.reply({ ephemeral: true, content: 'No quotes saved yet. Use `/quote add` to save one.' });
 const q = quotes[Math.floor(Math.random() * quotes.length)];
 const idx = quotes.indexOf(q) + 1;
 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(0x5865f2)
 .setDescription(`*"${q.text}"*`)
 .setFooter({ text: `— ${q.author} • Quote #${idx} of ${quotes.length}` })
 .setTimestamp(new Date(q.timestamp)),
 ]});
 }

 if (sub === 'list') {
 const quotes = data[guildId];
 if (!quotes?.length) return interaction.reply({ ephemeral: true, content: 'No quotes saved yet.' });
 const last10 = quotes.slice(-10);
 const startIdx = quotes.length - last10.length + 1;
 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setTitle(` Server Quotes (${quotes.length} total)`)
 .setColor(0x5865f2)
 .setDescription(last10.map((q, i) =>
 `**#${startIdx + i}** *"${q.text.slice(0, 80)}"* — ${q.author}`
 ).join('\n')),
 ]});
 }

 if (sub === 'delete') {
 const num = interaction.options.getInteger('number');
 const quotes = data[guildId];
 if (!quotes || num < 1 || num > quotes.length) {
 return interaction.reply({ ephemeral: true, content: `Invalid quote number. You have ${quotes?.length ?? 0} quotes.` });
 }
 const removed = quotes.splice(num - 1, 1)[0];
 save(data);
 return interaction.reply({ ephemeral: true, content: `Deleted quote #${num}: *"${removed.text.slice(0, 60)}"*` });
 }
 },

 async executePrefix(message, args) {
 const sub = args[0]?.toLowerCase();
 const data = load();
 const guildId = message.guild.id;
 if (!data[guildId]) data[guildId] = [];

 if (!sub || sub === 'random') {
 const quotes = data[guildId];
 if (!quotes?.length) return message.reply('No quotes yet. Use `?quote add <text>`');
 const q = quotes[Math.floor(Math.random() * quotes.length)];
 return message.reply({ embeds: [
 new EmbedBuilder().setColor(0x5865f2)
 .setDescription(`*"${q.text}"*`)
 .setFooter({ text: `— ${q.author}` }),
 ]});
 }

 if (sub === 'add') {
 const text = args.slice(1).join(' ');
 if (!text) return message.reply('Usage: `?quote add <text>`');
 data[guildId].push({ text, author: message.author.username, addedBy: message.author.tag, timestamp: new Date().toISOString() });
 save(data);
 return message.reply(`Quote saved! (#${data[guildId].length})`);
 }

 if (sub === 'list') {
 const quotes = data[guildId];
 if (!quotes?.length) return message.reply('No quotes yet.');
 const last5 = quotes.slice(-5);
 return message.reply(last5.map((q, i) => `**#${quotes.length - last5.length + i + 1}** "${q.text.slice(0, 60)}" — ${q.author}`).join('\n'));
 }
 },
};