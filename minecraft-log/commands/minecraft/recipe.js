'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

// Common recipes: [item_name]: { result, grid: 3x3 array (use . for empty), shapeless? }
const RECIPES = {
 'crafting table': { result: ' Crafting Table', grid: ['WW.', 'WW.', '...'], note: 'W = any planks' },
 'chest': { result: ' Chest', grid: ['WWW', 'W.W', 'WWW'], note: 'W = any planks' },
 'furnace': { result: ' Furnace', grid: ['CCC', 'C.C', 'CCC'], note: 'C = cobblestone' },
 'torch': { result: ' Torch (4)', grid: ['C..', 'S..', '...'], note: 'C = coal/charcoal, S = stick' },
 'stick': { result: ' Stick (4)', grid: ['W..', 'W..', '...'], note: 'W = any planks' },
 'wooden pickaxe': { result: ' Wooden Pickaxe', grid: ['WWW', '.S.', '.S.'], note: 'W = planks, S = stick' },
 'stone pickaxe': { result: ' Stone Pickaxe', grid: ['CCC', '.S.', '.S.'], note: 'C = cobblestone, S = stick' },
 'iron pickaxe': { result: ' Iron Pickaxe', grid: ['III', '.S.', '.S.'], note: 'I = iron ingot, S = stick' },
 'diamond pickaxe': { result: ' Diamond Pickaxe', grid: ['DDD', '.S.', '.S.'], note: 'D = diamond, S = stick' },
 'wooden sword': { result: ' Wooden Sword', grid: ['.W.', '.W.', '.S.'], note: 'W = planks, S = stick' },
 'stone sword': { result: ' Stone Sword', grid: ['.C.', '.C.', '.S.'], note: 'C = cobblestone, S = stick' },
 'iron sword': { result: ' Iron Sword', grid: ['.I.', '.I.', '.S.'], note: 'I = iron ingot, S = stick' },
 'diamond sword': { result: ' Diamond Sword', grid: ['.D.', '.D.', '.S.'], note: 'D = diamond, S = stick' },
 'bow': { result: ' Bow', grid: ['.SC', 'S.C', '.SC'], note: 'S = stick, C = string' },
 'arrow': { result: ' Arrow (4)', grid: ['.F.', '.S.', '.T.'], note: 'F = flint, S = stick, T = feather' },
 'bucket': { result: ' Bucket', grid: ['I.I', '.I.', '...'], note: 'I = iron ingot' },
 'bed': { result: ' Bed', grid: ['...', 'WWW', 'PPP'], note: 'W = wool (any color), P = planks' },
 'door': { result: ' Door (3)', grid: ['WW.', 'WW.', 'WW.'], note: 'W = planks (or iron ingots for iron door)' },
 'ladder': { result: ' Ladder (3)', grid: ['S.S', 'SSS', 'S.S'], note: 'S = stick' },
 'shield': { result: ' Shield', grid: ['WIW', 'WWW', '.W.'], note: 'W = planks, I = iron ingot' },
 'anvil': { result: ' Anvil', grid: ['III', '.i.', 'iii'], note: 'I = iron block, i = iron ingot' },
 'enchanting table': { result: ' Enchanting Table', grid: ['.B.', 'DOD', 'OOO'], note: 'B = book, D = diamond, O = obsidian' },
 'bookshelf': { result: ' Bookshelf', grid: ['PPP', 'BBB', 'PPP'], note: 'P = planks, B = book' },
 'book': { result: ' Book', grid: ['P..', 'P..', 'L..'], shapeless: true, note: 'P = paper (x3), L = leather' },
 'paper': { result: ' Paper (3)', grid: ['SSS', '...', '...'], note: 'S = sugar cane' },
 'compass': { result: ' Compass', grid: ['.I.', 'IRI', '.I.'], note: 'I = iron ingot, R = redstone' },
 'clock': { result: ' Clock', grid: ['.I.', 'IGI', '.I.'], note: 'I = iron ingot, G = gold ingot' },
 'map': { result: ' Map', grid: ['PPP', 'PCP', 'PPP'], note: 'P = paper, C = compass' },
 'saddle': { result: ' Not craftable', grid: null, note: 'Found in chests or fishing' },
 'elytra': { result: ' Not craftable', grid: null, note: 'Found in End City ships' },
 'trident': { result: ' Not craftable', grid: null, note: 'Dropped by Drowned' },
};

function renderGrid(grid) {
 if (!grid) return null;
 const labels = { 'W': 'W', 'C': 'C', 'S': 'S', 'I': 'I', 'D': 'D', 'P': 'P',
 'B': 'B', 'L': 'L', 'R': 'R', 'G': 'G', 'F': 'F', 'T': 'T',
 'O': 'O', 'M': 'M', 'E': 'E', '.': '⬜', 'i': 'i' };
 return grid.map(row =>
 row.split('').map(c => c === '.' ? '⬜' : `[${c}]`).join(' ')
 ).join('\n');
}

function findRecipe(query) {
 const q = query.toLowerCase().trim();
 // Exact match first
 if (RECIPES[q]) return { name: q, ...RECIPES[q] };
 // Partial match
 const key = Object.keys(RECIPES).find(k => k.includes(q) || q.includes(k));
 if (key) return { name: key, ...RECIPES[key] };
 return null;
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('recipe')
 .setDescription('Look up a Minecraft crafting recipe')
 .addStringOption(o => o.setName('item').setDescription('Item name (e.g. iron pickaxe, chest, bow)').setRequired(true)),

 async execute(interaction) {
 const query = interaction.options.getString('item');
 const recipe = findRecipe(query);

 if (!recipe) {
 const available = Object.keys(RECIPES).join(', ');
 return interaction.reply({ ephemeral: true, embeds: [
 new EmbedBuilder().setColor(0xed4245).setTitle('Recipe Not Found')
 .setDescription(`No recipe found for **${query}**.`)
 .addFields({ name: 'Available items', value: available.slice(0, 1024) }),
 ]});
 }

 const embed = new EmbedBuilder()
 .setTitle(`Recipe: ${recipe.result}`)
 .setColor(0x57f287)
 .setFooter({ text: 'Minecraft crafting recipe' })
 .setTimestamp();

 if (recipe.grid) {
 embed.addFields(
 { name: 'Crafting Grid', value: `\`\`\`\n${recipe.grid.join('\n')}\n\`\`\`` },
 { name: 'Key', value: recipe.note },
 );
 } else {
 embed.setDescription(recipe.note).setColor(0xfee75c);
 }

 return interaction.reply({ embeds: [embed] });
 },

 async executePrefix(message, args) {
 const query = args.join(' ');
 if (!query) return message.reply('Usage: `?recipe <item name>`');

 const recipe = findRecipe(query);
 if (!recipe) return message.reply(`No recipe found for **${query}**. Try: ${Object.keys(RECIPES).slice(0, 10).join(', ')}...`);

 const embed = new EmbedBuilder()
 .setTitle(`Recipe: ${recipe.result}`)
 .setColor(0x57f287);

 if (recipe.grid) {
 embed.addFields(
 { name: 'Crafting Grid', value: `\`\`\`\n${recipe.grid.join('\n')}\n\`\`\`` },
 { name: 'Key', value: recipe.note },
 );
 } else {
 embed.setDescription(recipe.note).setColor(0xfee75c);
 }

 return message.reply({ embeds: [embed] });
 },
};