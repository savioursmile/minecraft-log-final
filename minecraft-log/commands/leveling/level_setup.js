const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getThreshold } = require('../../utils/levels');

module.exports = {
 data: new SlashCommandBuilder()
 .setName('level_info')
 .setDescription('Learn how the leveling system works'),

 async execute(interaction) {
 await interaction.deferReply();

 // Build level table up to level 10
 const tableRows = [];
 for (let i = 0; i <= 10; i++) {
 const needed = getThreshold(i);
 const nextNeeded = getThreshold(i + 1);
 const toNext = nextNeeded - needed;
 tableRows.push(`**Level ${i}** — unlocks at **${needed}** achievements (+${toNext} to next)`);
 }
 tableRows.push('**Level 11+** — continues, +8 achievements per level');

 const overviewEmbed = new EmbedBuilder()
 .setTitle('Level System Overview')
 .setColor(0x5865f2)
 .setDescription(
 'Every time a Minecraft player linked to a Discord user earns an advancement, ' +
 'their Discord account gains progress toward the next level.\n\n' +
 'Advancements are earned in-game by completing challenges, milestones, and goals.\n\n' +
 '**How to link a Minecraft account:**\n' +
 'Use `/user_assign add` to map a Minecraft username to a Discord user.\n' +
 'Once linked, all their advancements will count toward levels.\n\n' +
 '**Commands:**\n' +
 '`/level check` — check your current level and progress\n' +
 '`/level check @user` — check someone else\'s level\n' +
 '`/level leaderboard` — see the top players\n' +
 '`?level` — prefix version of level check\n' +
 '`?level leaderboard` — prefix version of leaderboard'
 )
 .setTimestamp();

 const levelsEmbed = new EmbedBuilder()
 .setTitle('Level Thresholds')
 .setColor(0x5865f2)
 .setDescription(tableRows.join('\n'))
 .setFooter({ text: 'Levels beyond 10 increase by +8 achievements each' })
 .setTimestamp();

 const exampleEmbed = new EmbedBuilder()
 .setTitle('Example Walkthrough')
 .setColor(0x5865f2)
 .addFields(
 {
 name: '1. Link your account',
 value: 'An admin runs `/user_assign add minecraft_username:Steve display_name:@Steve`\nNow Steve\'s Minecraft advancements count toward their Discord level.',
 },
 {
 name: '2. Earn advancements in-game',
 value: 'Steve completes "We Need to Go Deeper" in Minecraft.\nThe bot detects it and adds +1 achievement to Steve\'s profile.',
 },
 {
 name: '3. Level up notification',
 value: 'If Steve hit a level threshold, the bot posts a level-up embed in the advancement log channel showing their old and new level.',
 },
 {
 name: '4. Check progress anytime',
 value: 'Steve runs `/level check` in Discord to see their current level, total achievements, and progress bar toward the next level.',
 },
 )
 .setTimestamp();

 const progressEmbed = new EmbedBuilder()
 .setTitle('Progress Bar Example')
 .setColor(0x5865f2)
 .setDescription(
 'When you run `/level check`, you will see a progress bar like this:\n\n' +
 '`[████████░░]` 8 / 10 achievements\n\n' +
 'Each block represents your progress toward the next level threshold.'
 )
 .addFields(
 { name: 'Level 0', value: 'Starting point — 0 achievements', inline: true },
 { name: 'Level 1', value: '1 achievement', inline: true },
 { name: 'Level 2', value: '3 achievements', inline: true },
 { name: 'Level 3', value: '5 achievements', inline: true },
 { name: 'Level 4', value: '10 achievements', inline: true },
 { name: 'Level 5', value: '15 achievements', inline: true },
 )
 .setFooter({ text: 'Use /level check to see your own progress' })
 .setTimestamp();

 await interaction.editReply({ embeds: [overviewEmbed] });
 await interaction.followUp({ embeds: [levelsEmbed] });
 await interaction.followUp({ embeds: [exampleEmbed] });
 await interaction.followUp({ embeds: [progressEmbed] });
 },

 async executePrefix(message) {
 const tableRows = [];
 for (let i = 0; i <= 10; i++) {
 const needed = getThreshold(i);
 const nextNeeded = getThreshold(i + 1);
 const toNext = nextNeeded - needed;
 tableRows.push(`**Level ${i}** — unlocks at **${needed}** achievements (+${toNext} to next)`);
 }
 tableRows.push('**Level 11+** — continues, +8 achievements per level');

 const overviewEmbed = new EmbedBuilder()
 .setTitle('Level System Overview')
 .setColor(0x5865f2)
 .setDescription(
 'Every time a Minecraft player linked to a Discord user earns an advancement, ' +
 'their Discord account gains progress toward the next level.\n\n' +
 '**Commands:**\n' +
 '`/level check` — check your current level and progress\n' +
 '`/level check @user` — check someone else\'s level\n' +
 '`/level leaderboard` — see the top players'
 )
 .setTimestamp();

 const levelsEmbed = new EmbedBuilder()
 .setTitle('Level Thresholds')
 .setColor(0x5865f2)
 .setDescription(tableRows.join('\n'))
 .setFooter({ text: 'Levels beyond 10 increase by +8 achievements each' })
 .setTimestamp();

 await message.reply({ embeds: [overviewEmbed] });
 await message.channel.send({ embeds: [levelsEmbed] });
 },
};