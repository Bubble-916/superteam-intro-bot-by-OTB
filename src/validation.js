/**
 * Module for validating introduction messages
 * Uses AI to validate all 4 fields in a single comprehensive check
 */

const ai = require('./ai');

/**
 * Comprehensive AI validation for all intro fields (occupation, location, fun fact, contribution)
 * Validates all 4 fields in a single API call for efficiency
 */
async function validateIntroComprehensive(occupation, location, funFact, contribution) {
  // Skip if no API key available
  if (!process.env.GEMINI_API_KEY) {
    return {
      isValid: true,
      feedback: '✅ Introduction looks good!'
    };
  }

  try {
    const prompt = `Please validate the following information from someone's community introduction. Check if each field makes sense and is genuine:

1. Occupation: "${occupation}"
2. Location: "${location}"
3. Fun fact: "${funFact}"
4. How they want to contribute: "${contribution}"

Respond with ONLY "valid" or "invalid" followed by a specific reason if invalid (1-2 sentences max). 
Consider:
- Is the occupation a real job/role?
- Is the location a real place or reasonable description?
- Is the fun fact coherent and believable?
- Is the contribution statement genuine and reasonable?

If any field seems fake, spam, or doesn't make sense, respond with "invalid" and explain why.`;

    const response = await ai.callGemini(prompt, { max_tokens: 100, temperature: 0.2 });

    if (response.toLowerCase().startsWith('invalid')) {
      // Extract the reason from the response
      const reason = response.substring(7).trim() || 'Some fields don\'t seem valid. Please review and try again.';
      return {
        isValid: false,
        feedback: `❌ ${reason}`
      };
    }

    return {
      isValid: true,
      feedback: '✅ Everything looks great! Your introduction is ready.'
    };
  } catch (error) {
    console.log('AI validation failed, falling back to acceptance:', error.message);
    // On API error, accept the input rather than blocking the user
    return {
      isValid: true,
      feedback: '✅ Introduction looks good!'
    };
  }
}

module.exports = {
  validateIntroComprehensive
};
