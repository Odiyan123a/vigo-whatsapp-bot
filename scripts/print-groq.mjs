async function printGroqError() {
  const GROQ_API_KEY = process.env.GROQ_API_KEY || '';

  const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'user', content: 'hello' }
      ]
    })
  });

  console.log('Status:', groqRes.status);
  const data = await groqRes.json();
  console.log('Response:', data);
}

printGroqError();
