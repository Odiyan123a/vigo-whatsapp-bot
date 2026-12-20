import https from 'https';

const token = process.env.WHATSAPP_ACCESS_TOKEN || '';
if (!token) throw new Error('WHATSAPP_ACCESS_TOKEN is required');
const phoneNumberId = '1468217056367724';
const adminPhone = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
if (!adminPhone) throw new Error('NEXT_PUBLIC_WHATSAPP_NUMBER is required');

const message = `🤖 *VIGO AI SALES BOT IS CONNECTED!*

I am your 24/7 automated store assistant. Test me right now! Reply to this message with any question, for example:

👉 *Tell me about the earbuds*
👉 *What is the price of the watch?*
👉 *Can I pay via GPay or COD?*
👉 *I want to order sunglasses*

Type your reply below to see how I respond! 🚀`;

const postData = JSON.stringify({
  messaging_product: 'whatsapp',
  to: adminPhone,
  type: 'text',
  text: { body: message }
});

const req = https.request({
  hostname: 'graph.facebook.com',
  port: 443,
  path: `/v18.0/${phoneNumberId}/messages`,
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
}, (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => console.log('WhatsApp Delivery:', res.statusCode, body));
});

req.on('error', console.error);
req.write(postData);
req.end();
