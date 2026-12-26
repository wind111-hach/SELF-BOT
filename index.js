// Fix l Node 18: undici kay7tej global `File` li kayn ghir f Node 20+
if (typeof globalThis.File === 'undefined') {
  globalThis.File = require('node:buffer').File;
}

require('dotenv').config();
const { Client } = require('discord.js-selfbot-v13');
const {
  joinVoiceChannel,
  getVoiceConnection,
  entersState,
  VoiceConnectionStatus,
} = require('@discordjs/voice');

const { TOKEN, GUILD_ID, CHANNEL_ID } = process.env;

if (!TOKEN || !GUILD_ID || !CHANNEL_ID) {
  console.error('Khask tzid TOKEN, GUILD_ID o CHANNEL_ID f .env (ola f Variables dyal Railway).');
  process.exit(1);
}

const client = new Client();
let connecting = false;

async function connect() {
  if (connecting) return;
  connecting = true;
  try {
    const guild = client.guilds.cache.get(GUILD_ID);
    if (!guild) {
      console.log('Guild ma tlqatsh. Tأكد men GUILD_ID o bli l-account 3ndo server.');
      return;
    }

    const old = getVoiceConnection(GUILD_ID);
    if (old) old.destroy();

    const connection = joinVoiceChannel({
      channelId: CHANNEL_ID,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfMute: true,
      selfDeaf: false,
    });

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        // ila kan ghir reconnect 3adi, ntsnaw chwiya
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5000),
        ]);
      } catch {
        console.log('Tfasal men VC, ghadi n3awd nconnecti...');
        connection.destroy();
        setTimeout(connect, 5000);
      }
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 30000);
    console.log('Connected l VC');
  } catch (err) {
    console.error('Error f connect():', err.message);
    setTimeout(connect, 15000);
  } finally {
    connecting = false;
  }
}

client.on('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
  connect();

  // check kol 30 tanya, ila tfasal y3awd y-connecti
  setInterval(() => {
    if (!getVoiceConnection(GUILD_ID)) connect();
  }, 30000);
});

client.on('error', (e) => console.error('Client error:', e.message));
process.on('unhandledRejection', (e) => console.error('Unhandled:', e));

client.login(TOKEN);
