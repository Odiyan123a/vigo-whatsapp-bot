async function testGroqFinal() {
  const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
  const shippingFee = '40';
  const codFee = '49';
  const directive = 'When a customer asks for Cash on Delivery (COD), inform them that a COD fee of ₹49 will be applied to the order.';

  const systemPrompt = `You are VIGO, the friendly, professional, super-helpful AI sales assistant for Vigo store, an Indian online shopping store.

Store Policies & Details:
- Currency: Indian Rupees (₹)
- Payment Methods: Direct UPI and Cash on Delivery (COD).
- Shipping & Delivery Fee: Standard shipping is EXACTLY ₹${shippingFee} across India. FREE shipping on orders above ₹999.
- Cash on Delivery (COD) Fee: An extra COD fee of ₹${codFee} applies when choosing Cash on Delivery.
  When a customer asks about COD fee or chooses COD, inform them that an extra fee of ₹${codFee} applies.

🚨 LIVE STORE COMMANDER DIRECTIVE (HIGHEST PRIORITY - OBEY IMMEDIATELY):
"${directive}"`;

  const messages = [
    { role: 'system', content: systemPrompt },
    {
      role: 'system',
      content: `[LIVE STORE SETTINGS SYNC - DIRECTLY FROM ADMIN WEBSITE]:
- Delivery / Shipping Fee: ₹${shippingFee} across India (FREE above ₹999).
- Cash on Delivery (COD) Fee: ₹${codFee} extra on COD orders.
- ACTIVE OWNER DIRECTIVE: "${directive}". Enforce this rule strictly in your response!`
    },
    { role: 'user', content: 'do you have cod fee?' }
  ];

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-120b',
      messages,
      temperature: 0.3
    })
  });

  const data = await res.json();
  console.log('User Question: "do you have cod fee?"');
  console.log('AI Response:\n', data.choices?.[0]?.message?.content);
}

testGroqFinal();
