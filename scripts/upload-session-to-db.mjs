import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { createClient } from '@supabase/supabase-js';

// Read .env.local
const envText = fs.readFileSync('.env.local', 'utf-8');
const env = {};
envText.split('\n').forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] || '';
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    env[match[1]] = value.trim();
  }
});

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function uploadSession() {
  console.log('📦 Reading and compressing baileys_auth session folder...');
  const authDir = path.resolve('baileys_auth');
  if (!fs.existsSync(authDir)) {
    throw new Error('baileys_auth directory not found');
  }

  const files = fs.readdirSync(authDir);
  const sessionData = {};
  for (const file of files) {
    sessionData[file] = fs.readFileSync(path.join(authDir, file), 'utf-8');
  }

  const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(sessionData)));
  const base64Data = compressed.toString('base64');
  console.log(`✓ Compressed ${files.length} auth files to ${(base64Data.length / 1024).toFixed(1)} KB base64`);

  console.log('☁️ Uploading session to Supabase store_settings...');
  const { data: existing } = await supabase
    .from('store_settings')
    .select('key')
    .eq('key', 'baileys_session_compressed')
    .single();

  if (existing) {
    await supabase
      .from('store_settings')
      .update({ value: base64Data })
      .eq('key', 'baileys_session_compressed');
  } else {
    await supabase
      .from('store_settings')
      .insert({ key: 'baileys_session_compressed', value: base64Data });
  }

  console.log('🎉 SUCCESS: WhatsApp session credentials safely backed up in the cloud!');
  console.log('Any cloud container can now restore this session and stay online 24/7 without scanning QR code!');
  process.exit(0);
}

uploadSession().catch(err => {
  console.error('Upload failed:', err);
  process.exit(1);
});
