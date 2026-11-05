import fs from 'fs';

async function fetchAndSaveQr() {
  try {
    const res = await fetch('https://vigo-whatsapp-bot.onrender.com');
    const html = await res.text();
    const match = html.match(/src="data:image\/png;base64,([^"]+)"/);
    if (match && match[1]) {
      const buffer = Buffer.from(match[1], 'base64');
      fs.writeFileSync('C:/Users/User/.gemini/antigravity/brain/ea150fdd-3523-46d9-9fb2-a795244409a0/whatsapp_qr.png', buffer);
      console.log('SUCCESS: Saved fresh QR to whatsapp_qr.png, size:', buffer.length);
    } else {
      console.log('No QR code found in response yet.');
    }
  } catch (err) {
    console.error('Error fetching QR:', err.message);
  }
}

fetchAndSaveQr();
