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

const GROQ_API_KEY = env.GROQ_API_KEY;

async function testAIChat(customerMessage) {
  console.log(`\n💬 Customer says: "${customerMessage}"`);
  console.log("🤖 VIGO AI Thinking...");

  const systemPrompt = `You are VIGO, the friendly, helpful AI sales assistant for VIGO STORE, a trendy Indian online reselling store.
Your goal is to assist customers, answer questions about products, check availability, guide them through placing orders, and provide order updates.

Store Policies:
- Currency: Indian Rupees (₹)
- Payment Methods: Direct UPI (GPay, PhonePe, Paytm, BHIM, CRED to ***REMOVED_UPI_ID***) and Cash on Delivery (COD).
- Shipping: ₹49 flat shipping. FREE shipping on orders above ₹999.
- Delivery: 3-5 business days across India.

Products Available:
1. Ultra Wireless Bluetooth Earbuds TWS - ₹649 (ANC, 24hr battery, deep bass)
2. Vintage Polarized Sunglasses - ₹349 (UV400 protective, retro stylish metal frame)
3. Smart Sunset LED Projector Lamp - ₹399 (16-color RGB rainbow, 360 rotation, USB powered)
4. Men Luxury Analog Watch (Black Dial) - ₹499 (Water-resistant, date display, premium stainless steel)

Tone: Polite, concise, friendly, helpful. Use WhatsApp formatting (bold with *asterisks*, emojis). Keep answers short and direct.`;

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-120b',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: customerMessage }
      ],
      temperature: 0.7,
      max_tokens: 300
    })
  });

  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content;
  console.log(`\n✨ AI Reply:\n${reply}`);
}

async function run() {
  await testAIChat("Hi, I want to know about the earbuds. Is it good for gym and what is the battery life and price?");
  await testAIChat("Can I pay via GPay or COD? How many days to deliver in Mumbai?");
}

run().catch(console.error);
