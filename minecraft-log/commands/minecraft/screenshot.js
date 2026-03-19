'use strict';

const { SlashCommandBuilder, AttachmentBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('screenshot')
    .setDescription("Take an isometric view screenshot of the bot's surroundings"),

  async execute(interaction) {
    await interaction.deferReply();
    await interaction.editReply({ content: 'Rendering...' });

    let mcBotController;
    try { mcBotController = require('../../index').mcBotController; } catch {
      return interaction.editReply({ content: 'Could not access the Minecraft bot.' });
    }

    if (!mcBotController.isRunning()) {
      return interaction.editReply({ content: 'Minecraft bot is not running.' });
    }

    const bot = mcBotController.getBot();
    if (!bot?.entity) {
      return interaction.editReply({ content: 'Bot has not spawned yet.' });
    }

    try {
      const { generateScreenshot } = require('../../utils/screenshot_handler');
      const buf = await generateScreenshot(bot);
      const pos = bot.entity.position;
      const attachment = new AttachmentBuilder(buf, { name: 'screenshot.png' });

      return interaction.editReply({
        content: null,
        files: [attachment],
        embeds: [
          new EmbedBuilder()
            .setTitle('Bot View')
            .setColor(0x5865f2)
            .setImage('attachment://screenshot.png')
            .addFields(
              { name: 'X', value: String(Math.floor(pos.x)), inline: true },
              { name: 'Y', value: String(Math.floor(pos.y)), inline: true },
              { name: 'Z', value: String(Math.floor(pos.z)), inline: true },
            )
            .setTimestamp(),
        ],
      });
    } catch (err) {
      if (err.message?.includes('canvas')) {
        return interaction.editReply({ content: 'Missing dependency. Run `npm install canvas`.' });
      }
      return interaction.editReply({ content: `Failed: ${err.message}` });
    }
  },
};