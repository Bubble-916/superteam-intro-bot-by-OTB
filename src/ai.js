const axios = require('axios');

/**
 * AI helper using Google Gemini API (free tier available)
 * Fallback to local template if no key or API fails
 * 
 * Required env:
 *  - GEMINI_API_KEY (get free key from https://aistudio.google.com/app/apikeys)
 */

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent';

async function callGemini(prompt, opts = {}) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY');
  }

  console.log(`🤖 Calling Google Gemini API...`);

  const body = {
    contents: [
      {
        parts: [
          {
            text: prompt
          }
        ]
      }
    ],
    generationConfig: {
      temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.25,
      maxOutputTokens: opts.max_tokens || 1200,
      topP: 0.95,
      topK: 40
    }
  };

  try {
    const res = await axios.post(`${GEMINI_API_URL}?key=${apiKey}`, body, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    // Gemini returns response in candidates array
    if (res.data && res.data.candidates && res.data.candidates[0]) {
      const candidate = res.data.candidates[0];
      const content = candidate.content?.parts?.[0]?.text;
      
      // Check if response was cut short
      const finishReason = candidate.finishReason;
      if (finishReason === 'MAX_TOKENS') {
        console.warn('⚠️ Gemini response was cut short due to token limit. Consider increasing maxOutputTokens.');
      }
      
      if (content) {
        console.log(`✅ Gemini response received (${content.length} chars, finishReason: ${finishReason})`);
        return content;
      }
    }

    console.error('Unexpected Gemini response:', JSON.stringify(res.data));
    throw new Error('Unexpected response format from Gemini');
  } catch (error) {
    if (error.response) {
      console.error('Gemini API Error:', error.response.status, error.response.data);
      throw new Error(`Gemini API error: ${error.response.status} - ${JSON.stringify(error.response.data)}`);
    }
    throw error;
  }
}

function buildPrompt(session) {
  const details = [];
  if (session.name) details.push(`Name: ${session.name}`);
  if (session.occupation) details.push(`Occupation: ${session.occupation}`);
  if (session.location) details.push(`Location: ${session.location}`);
  if (session.fun_fact) details.push(`Fun fact: ${session.fun_fact}`);
  if (session.intro_statement) details.push(`Contribution intent: ${session.intro_statement}`);

  return `You are a friendly community manager helping craft introductions for a tech community group.

Here are user details:
${details.join('\n')}

Create a polished, warm, and DETAILED introduction suitable for posting in a Telegram tech community group. 
IMPORTANT: Include ALL of the following elements in a natural flow:
- A casual greeting with their name
- Their occupation or role
- Their location
- A fun personal fact about them
- How they want to contribute to the community

Make sure all the user details are included. Keep it between 100-200 words, friendly, authentic, and conversational. Provide ONLY the introduction text (no commentary or explanation). Make sure it is complete and flows naturally.`;
}

async function suggestIntro(session = {}) {
  // If there's no API key, fall back to simple formatting
  if (!process.env.GEMINI_API_KEY) {
    const lines = [];
    const name = session.name || '';
    const occ = session.occupation || '';
    const loc = session.location || '';
    const fact = session.fun_fact || '';
    const intent = session.intro_statement || '';

    if (name) lines.push(`Hey everyone! I'm ${name} 👋`);
    if (occ) lines.push(`${occ}`);
    if (loc) lines.push(`📍 Based in ${loc}`);
    if (fact) lines.push(`🧠 Fun fact: ${fact}`);
    if (intent) lines.push(`🤝 Looking to contribute: ${intent}`);

    if (lines.length === 0) return 'Please provide some intro details first.';
    return lines.join('\n\n');
  }

  const prompt = buildPrompt(session);
  try {
    console.log('🧾 Gemini prompt length (chars):', prompt.length);
    console.log('🧾 Gemini prompt sent:\n-----\n' + prompt + '\n-----');
    const completion = await callGemini(prompt, { max_tokens: 1200, temperature: 0.2 });

    if (typeof completion === 'string') {
      return completion.trim();
    }

    return String(completion);
  } catch (err) {
    // On error, fallback to formatted template
    console.error('AI suggestion error:', err.message || err);
    const lines = [];
    if (session.name) lines.push(`Hey everyone! I'm ${session.name} 👋`);
    if (session.occupation) lines.push(`${session.occupation}`);
    if (session.location) lines.push(`📍 Based in ${session.location}`);
    if (session.fun_fact) lines.push(`🧠 Fun fact: ${session.fun_fact}`);
    if (session.intro_statement) lines.push(`🤝 Looking to contribute: ${session.intro_statement}`);
    return lines.join('\n\n') || 'Unable to generate suggestion right now.';
  }
}

module.exports = {
  callGemini,
  suggestIntro
};
