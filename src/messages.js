/**
 * Welcome and guidance messages for the bot
 */

const START_MESSAGE = `👋 *Welcome to Superteam MY!*

I'm excited to have you here! Let me take you through a quick introduction process so the community can get to know you better.

This will take just a few minutes, and I'll guide you through each step. Ready? Let's go! 🚀

No pressure to be perfect — just be you! ✨

Click the button below to start:`;

const INTRO_STEP_1_PROMPT = `📝 *Step 1 of 5: What is your name?*

Please share your name (first name, full name, or how you'd like to be called in the community).`;

const INTRO_STEP_2_PROMPT = `💼 *Step 2 of 5: What do you do?*

Please tell us about your occupation or what you do (e.g., "Software Engineer at TechCorp", "Freelance Designer", "Student in CS", etc.).`;

const INTRO_STEP_3_PROMPT = `📍 *Step 3 of 5: Where are you based?*

Please share your location or city.`;

const INTRO_STEP_4_PROMPT = `🧠 *Step 4 of 5: One fun fact about you*

Tell us something interesting about yourself! (e.g., a hobby, an achievement, something that makes you unique, or how you got into tech).`;

const INTRO_STEP_5_PROMPT = `🤝 *Step 5 of 5: How do you want to contribute?*

How are you looking to contribute to Superteam MY? (e.g., "Help with development", "Connect people", "Share knowledge", "Build together", etc.).`;

const INTRO_VALIDATION_ERROR = (step, feedback) => `
❌ *Let's try that again!*

${feedback}

Please try again for Step ${step}:
`;

const INTRO_CONFIRMATION = (name, occupation, location, funFact, statement) => `
📋 *Review Your Introduction*

*Name:* ${name}
*What you do:* ${occupation}
*Based in:* ${location}
*Fun fact:* ${funFact}
*How you'll contribute:* ${statement}

If everything looks good, click "Confirm" to post your introduction to the group. Click "Restart" to restart the introduction process.
Or try out our AI Polish feature to get a polished intro suggestion based on your inputs! (Beta)
`;

const INTRO_POSTED_MESSAGE = (name) => `
🎉 *Welcome ${name}!*

Your introduction has been recorded and you now have full access to the community! You can now post and participate in all group discussions.

Remember to follow our community guidelines and let's build together! 🚀
`;

const INTRO_POSTED_TO_GROUP = (name, occupation, location, funFact, intent, statement, userId, username) => `
✨ *New Member Introduction*

${username ? `@${username}` : `[call](tg://user?id=${userId})`}

💼 *${occupation}*

📍 *Based in: ${location}*

🧑‍🎓 *Fun fact: ${funFact}*

🤝 *Looking to contribute: ${intent}*

*Excited to build alongside all of you — feel free to reach out anytime 🙌*

${statement}`;

const EXAMPLE_INTRO = `✨ *Example Introduction*

Hey everyone! I'm Marianne 👋

Together with Han, we are Co-Leads of Superteam Malaysia!

📍 Based in Kuala Lumpur and Network School

🧑‍🎓 Fun fact: My first Solana project was building an AI Telegram trading bot, and that's how I found myself in Superteam MY!

🤝 Looking to contribute by:
• Connecting builders with the right mentors, partners, and opportunities
• Helping teams refine their story, demos, and go-to-market
• Supporting members who want to go from "building quietly" → "shipping publicly"

Excited to build alongside all of you — feel free to reach out anytime 🙌`;

const ADMIN_HELP_MESSAGE = `🤖 *Bot Help & Admin Commands*

⚙️ *Available Commands:*
/status - Check your introduction status
/help - Show this help message
/example - Show an example introduction

👨‍💼 *Admin Commands:* \`(requires admin rights)\`
/markintro &lt;username&gt; - Manually mark user as introduced
/stats - Show onboarding statistics
/reset &lt;username&gt; - Reset a user's introduction status

💡 *Need help?* Contact an admin or post in #general`;

module.exports = {
  START_MESSAGE,
  INTRO_STEP_1_PROMPT,
  INTRO_STEP_2_PROMPT,
  INTRO_STEP_3_PROMPT,
  INTRO_STEP_4_PROMPT,
  INTRO_STEP_5_PROMPT,
  INTRO_VALIDATION_ERROR,
  INTRO_CONFIRMATION,
  INTRO_POSTED_MESSAGE,
  INTRO_POSTED_TO_GROUP,
  EXAMPLE_INTRO,
  ADMIN_HELP_MESSAGE
};
