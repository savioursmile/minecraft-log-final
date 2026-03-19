'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const RESPONSES = [
 // Positive
 { text: 'Yes, definitely.', color: 0x57f287 },
 { text: 'Without a doubt.', color: 0x57f287 },
 { text: 'As I see it, yes.', color: 0x57f287 },
 { text: 'Most likely.', color: 0x57f287 },
 { text: 'Outlook good.', color: 0x57f287 },
 { text: 'Signs point to yes.', color: 0x57f287 },
 // Neutral
 { text: 'Ask again later.', color: 0xfee75c },
 { text: 'Better not tell you now.', color: 0xfee75c },
 { text: 'Cannot predict now.', color: 0xfee75c },
 { text: 'Concentrate and ask again.', color: 0xfee75c },
 // Negative
 { text: 'Don\'t count on it.', color: 0xed4245 },
 { text: 'My reply is no.', color: 0xed4245 },
 { text: 'My sources say no.', color: 0xed4245 },
 { text: 'Outlook not so good.', color: 0xed4245 },
 { text: 'Very doubtful.', color: 0xed4245 },
];

module.exports = {
 data: new SlashCommandBuilder()
 .setName('8ball')
 .setDescription('Ask the magic 8-ball a question')
 .addStringOption(o => o.setName('question').setDescription('Your question').setRequired(true)),

 async execute(interaction) {
 const question = interaction.options.getString('question');
 const response = RESPONSES[Math.floor(Math.random() * RESPONSES.length)];

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setTitle(' Magic 8-Ball')
 .setColor(response.color)
 .addFields(
 { name: 'Question', value: question },
 { name: 'Answer', value: response.text },
 )
 .setTimestamp(),
 ]});
 },

 async executePrefix(message, args) {
 const question = args.join(' ');
 if (!question) return message.reply('Ask a question! Usage: `?8ball <question>`');
 const response = RESPONSES[Math.floor(Math.random() * RESPONSES.length)];
 return message.reply({ embeds: [
 new EmbedBuilder()
 .setTitle(' Magic 8-Ball')
 .setColor(response.color)
 .addFields(
 { name: 'Question', value: question },
 { name: 'Answer', value: response.text },
 ).setTimestamp(),
 ]});
 },
};