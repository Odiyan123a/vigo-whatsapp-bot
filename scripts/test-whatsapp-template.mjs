import https from 'https';
import fs from 'fs';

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

const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID || '1468217056367724';
const accessToken = env.WHATSAPP_ACCESS_TOKEN;
const adminPhone = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
if (!adminPhone) throw new Error('NEXT_PUBLIC_WHATSAPP_NUMBER is required');

const postData = JSON.stringify({
  messaging_product: 'whatsapp',
  to: adminPhone,
  type: 'template',
  template: {
    name: 'hello_world',
    language: { code: 'en_US' }
  }
});

const options = {
  hostname: 'graph.facebook.com',
  port: 443,
  path: `/v18.0/${phoneNumberId}/messages`,
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = https.request(options, (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    console.log(`Status Code: ${res.statusCode}`);
    console.log('Response:', body);
  });
});

req.on('error', (e) => {
  console.error('Request Error:', e);
});

req.write(postData);
req.end();
