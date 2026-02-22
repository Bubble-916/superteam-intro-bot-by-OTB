# 🚀 Quick Start Guide

Get your Superteam Telegram onboarding bot running in **5 minutes**!

---

## Prerequisites

- ✅ **Telegram Bot Token** (from [@BotFather](https://t.me/botfather))
- ✅ **Main Group Chat ID** (your Telegram group ID)
- ✅ **Node.js 16+** OR **Docker**
- ⭐ **Optional**: Google Gemini API key for AI-powered intro validation & suggestions (free tier available)

---

## Step 1: Create Your Bot Token

1. Open Telegram and message [@BotFather](https://t.me/botfather)
2. Send `/newbot` and follow prompts
3. Copy your token (looks like: `123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11`)

---

## Step 2: Get Your Chat IDs

Add the bot to your groups and send a test message. The bot will log chat IDs when it starts:

```bash
# Option 1: These appear in logs when bot starts
npm start
# Then send a message in your group
# Look for: "Message received in chat: -1001234567890"

# Option 2: Use Telegram ID tools
# https://t.me/userinfobot
```

**Group IDs** typically start with `-100` (e.g., `-1001234567890`)

---

## Step 3: Install & Configure

### Local Setup (Node.js)

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Edit .env with your values
nano .env
```

Add these required variables:
```env
# Required: Your Telegram bot token from @BotFather
BOT_TOKEN=your_bot_token_here

# Required: Your main group chat ID
MAIN_GROUP_ID=-1001234567890

# Optional: Your Telegram user ID (enables admin commands: /stats, /markintro, /reset)
ADMIN_USER_ID=

# Optional: Google Gemini API key for AI-powered features
# Get free key at: https://aistudio.google.com/app/apikeys
GEMINI_API_KEY=
```

```bash
# 3. Install dependencies
npm install

# 4. Start the bot
npm start
```

✅ You should see:
```
✅ Database initialized successfully
✅ Bot is running!
```

---

## Step 4 (Alternative): Docker Setup

```bash
# 1. Copy and configure
cp .env.example .env
nano .env

# 2. Run with Docker Compose
docker-compose up -d

# 3. View logs
docker-compose logs -f telegram-bot
```

---

## Step 5: Test Your Bot

1. **Ensure bot is an admin** in the main group (group settings → administrators)
   - Permissions needed: read messages, send messages, delete messages
2. **Join with a test account** and verify:
   - ✅ Welcome DM with onboarding instructions
   - ✅ Blocked message when posting in main group (with helpful reminder)
   - ✅ 5-step guided introduction flow when user completes intro
   - ✅ Access granted after successful introduction
3. **Check user commands**:
   ```
   /start          - Start/check onboarding status
   /status         - Check introduction status
   /example        - View example introduction
   /suggestintro   - Get AI-polished intro suggestion (with GEMINI_API_KEY)
   /help           - Show all commands
   ```
4. **Check admin commands** (requires ADMIN_USER_ID):
   ```
   /stats          - View onboarding statistics
   /markintro USERNAME   - Manually approve a user
   /reset USERNAME       - Reset user's introduction status
   ```

---

## What Happens During Onboarding?

1. **New member joins** → Bot sends welcome DM with onboarding invitation
2. **Member clicks start** → 5-step guided introduction process
   - Step 1: Name
   - Step 2: Occupation/what you do
   - Step 3: Location
   - Step 4: Fun fact
   - Step 5: How you want to contribute
3. **AI validation** (optional, if GEMINI_API_KEY provided) → Ensures quality introductions
4. **Introduction posted** → Message posted and pinned in main group
5. **Auto-unpin after 1 day** → Message unpinned automatically to keep group clean
6. **Full access granted** → User can now post freely in main group

## Common Issues

| Problem | Solution |
|---------|----------|
| **Bot doesn't respond** | Check BOT_TOKEN in .env, verify bot is admin, run `npm start 2>&1 \| tee bot.log` |
| **Chat ID not found** | Send message in group with bot running, check console output |
| **Permission errors** | Add bot as admin with: read, send, delete message permissions |
| **npm install fails** | Try: `rm -rf node_modules package-lock.json && npm install` |
| **Docker issues** | Run: `docker-compose down && docker-compose up -d --build` |
| **AI features not working** | Add GEMINI_API_KEY to .env; bot still works without it (falls back to heuristic validation) |

---

## Next Steps

1. **Enable AI Features** (optional): Set up GEMINI_API_KEY for AI-powered intro validation and polish suggestions
2. **Full Documentation**: See [README.md](README.md) for complete features, customization, and advanced configuration
3. **Deploy**: Use Docker for production or deploy to Railway/Replit
4. **Customize**: Edit `src/messages.js` for custom welcome messages and prompts
5. **Monitor**: Use `/stats` command to track onboarding metrics

---

## Commands

### User Commands
- `/start` - Initialize bot and check onboarding status
- `/status` - Check your introduction status
- `/example` - View example introductions to get inspired
- `/suggestintro` - Get AI-polished suggestion for your intro (limited: 1 req every 10s, max 10/day)
- `/help` - Show all commands

### Admin Commands  
- `/stats` - View onboarding statistics (total users, intro rate)
- `/markintro <username>` - Manually approve a user as introduced
- `/reset <username>` - Reset user's introduction status (allows them to redo intro)

---

## Deployment Quick Reference

**VPS (Ubuntu/Debian)**:
```bash
git clone <repo> && cd telegram-bot
cp .env.example .env && nano .env
npm install && npm start    # Test
npm install -g pm2 && pm2 start bot.js --name "telegram-bot"
```

**Railway.app**: [Push to GitHub → Connect to Railway → Set secrets]

**Replit.com**: [Import GitHub repo → Set secrets → Run]

---

**🎉 You're all set!** Your bot should be running and ready to welcome members.

For detailed documentation, customization options, and troubleshooting, see **README.md**
