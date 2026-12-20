async function testGptOss() {
  const GROQ_API_KEY = process.env.GROQ_API_KEY || '';

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-120b',
      messages: [
        {
          role: 'system',
          content: `You are VIGO, the friendly AI sales assistant for Vigo store.
Store Policies:
- Currency: INR (₹)
- Payment Methods: Direct UPI and Cash on Delivery (COD).
- Shipping Fee: ₹40
- COD Fee: ₹49. When a customer chooses Cash on Delivery (COD), an extra COD fee of ₹49 applies.
- Master Directive: When a customer asks for Cash on Delivery (COD) or asks about COD fee, inform them that a COD fee of ₹49 will be applied to the order.`
        },
        { role: 'user', content: 'do you have cod fee?' }
      ],
      temperature: 0.3
    })
  });

  const data = await res.json();
  console.log('Status:', res.status);
  console.log('AI Reply:', data.choices?.[0]?.message?.content);
}

testGptOss();
