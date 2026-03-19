'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const net = require('net');

function pingMinecraft(host, port = 25565, timeout = 5000) {
 return new Promise((resolve) => {
 const socket = new net.Socket();
 let resolved = false;
 function done(result) { if (resolved) return; resolved = true; socket.destroy(); resolve(result); }
 socket.setTimeout(timeout);
 socket.on('timeout', () => done({ online: false }));
 socket.on('error', () => done({ online: false }));
 socket.connect(port, host, () => {
 const host_buf = Buffer.from(host, 'utf8');
 const handshake = Buffer.alloc(7 + host_buf.length);
 let offset = 0;
 handshake[offset++] = 0x00;
 handshake[offset++] = 0xff; handshake[offset++] = 0x05;
 handshake[offset++] = host_buf.length;
 host_buf.copy(handshake, offset); offset += host_buf.length;
 handshake.writeUInt16BE(port, offset); offset += 2;
 handshake[offset++] = 0x01;
 const lenBuf = Buffer.alloc(1); lenBuf[0] = handshake.length;
 socket.write(Buffer.concat([lenBuf, handshake, Buffer.from([0x01, 0x00])]));
 });
 let buf = Buffer.alloc(0);
 socket.on('data', (data) => {
 buf = Buffer.concat([buf, data]);
 const str = buf.toString('utf8');
 const s = str.indexOf('{'), e = str.lastIndexOf('}');
 if (s !== -1 && e !== -1) {
 try {
 const json = JSON.parse(str.slice(s, e + 1));
 done({
 online: true,
 players: json.players?.online ?? 0,
 max: json.players?.max ?? 0,
 sample: json.players?.sample ?? [],
 version: json.version?.name ?? 'Unknown',
 });
 } catch { /* keep buffering */ }
 }
 });
 });
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('online')
 .setDescription('See who is currently online on the Minecraft server'),

 async execute(interaction) {
 await interaction.deferReply();
 const host = process.env.HOST || process.env.MC_HOST;
 const port = parseInt(process.env.PORT || process.env.MC_PORT) || 25565;
 const result = await pingMinecraft(host, port);

 if (!result.online) {
 return interaction.editReply({ embeds: [
 new EmbedBuilder().setTitle('Server Offline').setColor(0xed4245)
 .setDescription('Could not reach the server right now.')
 .setTimestamp(),
 ]});
 }

 const playerList = result.sample?.length
 ? result.sample.map(p => `• ${p.name}`).join('\n')
 : result.players > 0 ? '*Player names not available*' : '*Nobody online*';

 return interaction.editReply({ embeds: [
 new EmbedBuilder()
 .setTitle('Who\'s Online')
 .setColor(result.players > 0 ? 0x57f287 : 0x95a5a6)
 .addFields(
 { name: 'Players', value: `${result.players} / ${result.max}`, inline: true },
 { name: 'Version', value: result.version, inline: true },
 { name: 'Online Now', value: playerList },
 )
 .setTimestamp(),
 ]});
 },

 async executePrefix(message) {
 const host = process.env.HOST || process.env.MC_HOST;
 const port = parseInt(process.env.PORT || process.env.MC_PORT) || 25565;
 const result = await pingMinecraft(host, port);

 if (!result.online) {
 return message.reply({ embeds: [
 new EmbedBuilder().setTitle('Server Offline').setColor(0xed4245)
 .setDescription('Could not reach the server.').setTimestamp(),
 ]});
 }

 const playerList = result.sample?.length
 ? result.sample.map(p => `• ${p.name}`).join('\n')
 : result.players > 0 ? '*Player names not available*' : '*Nobody online*';

 return message.reply({ embeds: [
 new EmbedBuilder()
 .setTitle('Who\'s Online')
 .setColor(result.players > 0 ? 0x57f287 : 0x95a5a6)
 .addFields(
 { name: 'Players', value: `${result.players} / ${result.max}`, inline: true },
 { name: 'Online Now', value: playerList },
 )
 .setTimestamp(),
 ]});
 },
};