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
let retryTimer = null;

// retry wa7ed f kol merra, bach ma ytrakmouch
function retry(delay) {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    connect();
  }, delay);
}

// destroy() kay-throw ila kant l connection deja destroyed
function destroy(connection) {
  if (connection && connection.state.status !== VoiceConnectionStatus.Destroyed) {
    connection.destroy();
  }
}

async function connect() {
  if (connecting) return;
  connecting = true;
  let connection;
  try {
    const guild = client.guilds.cache.get(GUILD_ID);
    if (!guild) {
      console.log('Guild ma tlqatsh. Tأكد men GUILD_ID o bli l-account 3ndo server.');
      return;
    }

    destroy(getVoiceConnection(GUILD_ID));

    connection = joinVoiceChannel({
      channelId: CHANNEL_ID,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfMute: true,
      selfDeaf: false,
    });

    const current = connection;
    connection.on(VoiceConnectionStatus.Disconnected, async (oldState, newState) => {
      console.log(`Disconnected (reason: ${newState.reason}, code: ${newState.closeCode ?? '-'})`);
      try {
        // ila kan ghir reconnect 3adi, ntsnaw chwiya
        await Promise.race([
          entersState(current, VoiceConnectionStatus.Signalling, 5000),
          entersState(current, VoiceConnectionStatus.Connecting, 5000),
        ]);
      } catch {
        console.log('Tfasal men VC, ghadi n3awd nconnecti...');
        destroy(current);
        retry(5000);
      }
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 30000);
    console.log('Connected l VC');
  } catch (err) {
    console.error('Error f connect():', err.message);
    destroy(connection);
    retry(15000);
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

client.login(TOKEN).catch((err) => {
  console.error('Login failed:', err.message, '- beddel TOKEN f Variables dyal Railway.');
  process.exit(1);
});
