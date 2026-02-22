#!/usr/bin/env node

/**
 * Bot Launcher
 * Entry point for the Telegram onboarding bot
 */

require('dotenv').config();
const OnboardingBot = require('./src/index');

async function main() {
  // Validate required environment variables
  const requiredEnvVars = ['BOT_TOKEN', 'MAIN_GROUP_ID'];
  const missing = requiredEnvVars.filter(v => !process.env[v]);

  if (missing.length > 0) {
    console.error('❌ Missing required environment variables:');
    missing.forEach(v => console.error(`   - ${v}`));
    console.error('\nℹ️ Copy .env.example to .env and fill in the values');
    process.exit(1);
  }

  // Create and start bot
  const bot = new OnboardingBot(process.env.BOT_TOKEN, {
    mainGroupId: parseInt(process.env.MAIN_GROUP_ID, 10),
    adminUserId: process.env.ADMIN_USER_ID ? parseInt(process.env.ADMIN_USER_ID, 10) : null,
    databasePath: process.env.DATABASE_PATH || './data/bot.db'
  });

  await bot.start();
}

main().catch(error => {
  console.error('Failed to start bot:', error);
  process.exit(1);
});
