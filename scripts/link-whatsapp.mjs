import { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestWaWebVersion, Browsers } from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcodeTerminal from 'qrcode-terminal';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import readline from 'readline';

const SUPABASE_URL = 'https://amcuigaixfgmokxuiouv.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = '***REMOVED_SUPABASE_KEY***';

const authFolder = path.resolve('baileys_auth_local');

async function backupSessionToSupabase() {
  console.log('\n☁️ Uploading authenticated session to Supabase database...');
  try {
    const credsPath = path.join(authFolder, 'creds.json');
    if (!fs.existsSync(credsPath)) throw new Error('creds.json missing');

    const files = fs.readdirSync(authFolder);
    const sessionData = {};
    for (const file of files) {
      sessionData[file] = fs.readFileSync(path.join(authFolder, file), 'utf-8');
    }

    const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(sessionData)));
    const base64Data = compressed.toString('base64');

    const res = await fetch(`${SUPABASE_URL}/rest/v1/store_settings?on_conflict=key`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({
        key: 'baileys_session_compressed',
        value: base64Data,
        updated_at: new Date().toISOString()
      })
    });

    if (res.ok) {
      console.log('🎉🎉🎉 [SUCCESS] SESSION SAVED TO SUPABASE CLOUD!');
      console.log('🚀 Render 24/7 cloud bot will now automatically load this session and stay ONLINE FOREVER!');
      return true;
    } else {
      const errText = await res.text();
      console.error('Failed to upload to Supabase:', errText);
      return false;
    }
  } catch (err) {
    console.error('Error backing up session:', err.message);
    return false;
  }
}

async function askQuestion(prompt) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function start() {
  console.log('\n======================================================');
  console.log('   VIGO STORE - BULLETPROOF 1-TIME WHATSAPP LINKER   ');
  console.log('======================================================');
  console.log('This links WhatsApp directly from your computer IP (no datacenter blocks).');
  console.log('Once linked, your session is saved to Supabase so Render runs 24/7!\n');

  let targetPhone = process.argv[2] || '';
  if (!targetPhone) {
    targetPhone = await askQuestion('Enter WhatsApp number with country code (e.g. ***REMOVED_PHONE_NUMBER***) or press ENTER for QR scan: ');
  }

  const cleanPhone = targetPhone.replace(/\D/g, '');

  if (fs.existsSync(authFolder)) {
    fs.rmSync(authFolder, { recursive: true, force: true });
  }

  const { state, saveCreds } = await useMultiFileAuthState(authFolder);
  const { version } = await fetchLatestWaWebVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: !cleanPhone,
    browser: Browsers.ubuntu('Chrome'),
    connectTimeoutMs: 60000,
    keepAliveIntervalMs: 25000,
  });

  sock.ev.on('creds.update', saveCreds);

  let codeRequested = false;

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !cleanPhone) {
      console.log('\n📲 Scan this QR code in WhatsApp (Settings -> Linked Devices -> Link a device):\n');
      qrcodeTerminal.generate(qr, { small: true });
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error)?.output?.statusCode;
      if (statusCode === DisconnectReason.loggedOut) {
        console.log('❌ Device logged out. Please run the script again.');
        process.exit(1);
      } else {
        console.log(`Connection closed (${statusCode}). Reconnecting in 3s...`);
        setTimeout(start, 3000);
      }
    } else if (connection === 'open') {
      const connectedUser = sock.user?.id?.split(':')[0] || 'Business';
      console.log('\n======================================================');
      console.log(`🎉 SUCCESS: +${connectedUser} LINKED TO WHATSAPP!`);
      console.log('======================================================\n');
      await saveCreds();
      await backupSessionToSupabase();
      console.log('\n✅ All done! You can close this script now. WhatsApp AI is 24/7 active in cloud!');
      process.exit(0);
    }
  });

  if (cleanPhone && !sock.authState.creds.registered) {
    console.log(`\n⏳ Connecting to WhatsApp servers for +${cleanPhone}...`);
    setTimeout(async () => {
      try {
        if (codeRequested) return;
        codeRequested = true;
        const code = await sock.requestPairingCode(cleanPhone);
        const formattedCode = code?.match(/.{1,4}/g)?.join('-') || code;
        console.log('\n======================================================');
        console.log(`🔑 YOUR 8-DIGIT PAIRING CODE IS:  ${formattedCode}`);
        console.log('======================================================');
        console.log('👉 Open WhatsApp on your phone:');
        console.log('   1. Tap Settings (or 3 dots ⋮) -> Linked Devices');
        console.log('   2. Tap Link a Device');
        console.log('   3. Tap "Link with phone number instead"');
        console.log(`   4. Enter code: ${formattedCode}\n`);
      } catch (err) {
        console.error('Failed to request pairing code:', err.message);
      }
    }, 4000);
  }
}

start();
