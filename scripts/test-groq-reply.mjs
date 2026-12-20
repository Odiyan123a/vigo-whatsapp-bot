async function testAiReply() {
  const SUPABASE_URL = 'https://amcuigaixfgmokxuiouv.supabase.co';
  const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const GROQ_API_KEY = process.env.GROQ_API_KEY || '';

  const sRes = await fetch(`${SUPABASE_URL}/rest/v1/store_settings?select=key,value`, {
    headers: { 'apikey': KEY, 'Authorization': `Bearer ${KEY}` }
  });
  const sData = await sRes.json();
  const settings = {};
  for (const s of sData) settings[s.key] = s.value;

  console.log('Settings:', settings);

  const masterDirective = settings.whatsapp_bot_directive;

  const systemPrompt = `You are VIGO, the friendly, professional, super-helpful AI sales assistant for Vigo store, an Indian online shopping store.
Your goal is to answer customer questions politely, recommend products, provide prices, confirm payment methods, and take orders.

Store Policies & Details:
- Currency: Indian Rupees (₹)
- Payment Methods: Direct UPI and Cash on Delivery (COD).
- Shipping & Delivery Fee: Standard shipping is EXACTLY ₹40 across India. FREE shipping on orders above ₹999.
- COD Fee: Cash on Delivery has an additional fee of ₹49.

9. 🚨 LIVE STORE COMMANDER DIRECTIVE (HIGHEST PRIORITY - OBEY IMMEDIATELY):
"${masterDirective}"
You must strictly enforce this directive in all customer replies!`;

  const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: 'do you have cod fee?' }
      ],
      temperature: 0.3
    })
  });

  const groqData = await groqRes.json();
  console.log('AI Reply:', groqData.choices[0].message.content);
}

testAiReply();
