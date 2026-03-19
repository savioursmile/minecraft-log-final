'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { denyIfNoAccess } = require('../../utils/adminCheck');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('ai-toggle')
 .setDescription('Enable or disable the AI mention/reply feature')
 .addStringOption(opt =>
 opt.setName('state')
 .setDescription('Turn AI on or off (leave blank to toggle)')
 .setRequired(false)
 .addChoices(
 { name: 'on', value: 'on' },
 { name: 'off', value: 'off' },
 )
 ),

 async execute(interaction) {
 if (await denyIfNoAccess(interaction)) return;

 const { aiState } = require('../../index');

 const choice = interaction.options.getString('state');

 // If a choice was given, set explicitly — otherwise flip
 if (choice === 'on') aiState.enabled = true;
 else if (choice === 'off') aiState.enabled = false;
 else aiState.enabled = !aiState.enabled;

 const on = aiState.enabled;

 return interaction.reply({ embeds: [
 new EmbedBuilder()
 .setColor(on ? 0x57f287 : 0xed4245)
 .setTitle(on ? ' AI Enabled' : ' AI Disabled')
 .setDescription(
 on
 ? 'The bot will now respond when **mentioned** or **replied to**.\nIt reads recent channel messages to give context-aware answers.'
 : 'The bot will **no longer respond** to mentions or replies.\nUse `/ai-toggle on` to re-enable.'
 )
 .addFields(
 { name: 'Status', value: on ? ' Online' : ' Offline', inline: true },
 { name: 'Toggled by', value: `<@${interaction.user.id}>`, inline: true },
 )
 .setFooter({ text: on ? 'Mention or reply to the bot to use it' : 'AI is off until toggled back on' })
 .setTimestamp(),
 ] });
 },

 async executePrefix(message) {
 if (await denyIfNoAccess(message)) return;

 const { aiState } = require('../../index');
 aiState.enabled = !aiState.enabled;
 const on = aiState.enabled;
 return message.reply(`${on ? ' AI enabled' : ' AI disabled'} — ${on ? 'bot will now respond to mentions/replies.' : 'bot will ignore mentions/replies.'}`);
 },
};
