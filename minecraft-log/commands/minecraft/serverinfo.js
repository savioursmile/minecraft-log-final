const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const net = require('net');

/**
 * Ping a Minecraft Java server and return { online, players, max, version, motd }
 */
function pingMinecraft(host, port = 25565, timeout = 5000) {
 return new Promise((resolve) => {
 const socket = new net.Socket();
 let resolved = false;

 function done(result) {
 if (resolved) return;
 resolved = true;
 socket.destroy();
 resolve(result);
 }

 socket.setTimeout(timeout);
 socket.on('timeout', () => done({ online: false }));
 socket.on('error', () => done({ online: false }));

 socket.connect(port, host, () => {
 // Send handshake + status request
 const host_buf = Buffer.from(host, 'utf8');
 const handshake = Buffer.alloc(7 + host_buf.length);
 let offset = 0;
 handshake[offset++] = 0x00; // packet id
 handshake[offset++] = 0xff; handshake[offset++] = 0x05; // protocol version (varint 755 = 1.17)
 handshake[offset++] = host_buf.length;
 host_buf.copy(handshake, offset); offset += host_buf.length;
 handshake.writeUInt16BE(port, offset); offset += 2;
 handshake[offset++] = 0x01; // next state: status

 const lenHandshake = Buffer.alloc(1);
 lenHandshake[0] = handshake.length;

 const statusRequest = Buffer.from([0x01, 0x00]);

 socket.write(Buffer.concat([lenHandshake, handshake, statusRequest]));
 });

 let buf = Buffer.alloc(0);
 socket.on('data', (data) => {
 buf = Buffer.concat([buf, data]);
 // Try to extract JSON from response
 const str = buf.toString('utf8');
 const jsonStart = str.indexOf('{');
 const jsonEnd = str.lastIndexOf('}');
 if (jsonStart !== -1 && jsonEnd !== -1) {
 try {
 const json = JSON.parse(str.slice(jsonStart, jsonEnd + 1));
 done({
 online: true,
 players: json.players?.online ?? 0,
 max: json.players?.max ?? 0,
 version: json.version?.name ?? 'Unknown',
 motd: typeof json.description === 'string'
 ? json.description
 : json.description?.text ?? 'No MOTD',
 });
 } catch { /* keep buffering */ }
 }
 });
 });
}

module.exports = {
 data: new SlashCommandBuilder()
 .setName('serverinfo')
 .setDescription('Check the Minecraft server status and player count'),

 async execute(interaction) {
 await interaction.deferReply();

 const host = process.env.MC_HOST;
 const port = parseInt(process.env.MC_PORT) || 25565;
 const result = await pingMinecraft(host, port);

 if (!result.online) {
 const embed = new EmbedBuilder()
 .setTitle('Server Status')
 .setColor(0xed4245)
 .addFields(
 { name: 'Status', value: 'Offline', inline: true },
 { name: 'Host', value: `${host}:${port}`, inline: true },
 )
 .setTimestamp();
 return interaction.editReply({ embeds: [embed] });
 }

 const embed = new EmbedBuilder()
 .setTitle('Server Status')
 .setColor(0x57f287)
 .addFields(
 { name: 'Status', value: 'Online', inline: true },
 { name: 'Players', value: `${result.players} / ${result.max}`, inline: true },
 { name: 'Version', value: result.version, inline: true },
 { name: 'Host', value: `${host}:${port}`, inline: true },
 { name: 'MOTD', value: result.motd || 'None', inline: false },
 )
 .setTimestamp();

 return interaction.editReply({ embeds: [embed] });
 },

 async executePrefix(message) {
 const host = process.env.MC_HOST;
 const port = parseInt(process.env.MC_PORT) || 25565;
 const result = await pingMinecraft(host, port);

 const embed = new EmbedBuilder()
 .setTitle('Server Status')
 .setColor(result.online ? 0x57f287 : 0xed4245)
 .addFields(
 { name: 'Status', value: result.online ? 'Online' : 'Offline', inline: true },
 { name: 'Host', value: `${host}:${port}`, inline: true },
 ...(result.online ? [
 { name: 'Players', value: `${result.players} / ${result.max}`, inline: true },
 { name: 'Version', value: result.version, inline: true },
 ] : []),
 )
 .setTimestamp();

 return message.reply({ embeds: [embed] });
 },
};