# 🤖 Superteam Telegram Onboarding Bot

A production-ready Telegram bot for managing member onboarding with automatic welcome messages, introduction validation, access control, and admin management tools.

**Quick Start**: See [QUICKSTART.md](QUICKSTART.md) to get running in 5 minutes!

## ✨ Features

✅ **New Member Detection** - Automatic welcome messages when users join
✅ **5-Step Guided Introduction** - Interactive DM flow for structured onboarding
✅ **AI-Powered Validation** - Uses Google Gemini to intelligently validate intro quality
✅ **Comprehensive Intro Format** - Collects name, occupation, location, fun fact, and contribution intent
✅ **Access Control** - Automatically blocks non-introduced users from main group
✅ **Message Management** - Pins high-quality intros, auto-unpins after 1 day to keep group clean
✅ **Admin Dashboard** - `/stats` command shows onboarding metrics and user breakdown
✅ **AI Suggestions** - `/suggestintro` command polishes user intros with rate limiting (10/day)
✅ **Persistent Storage** - SQLite database tracks all user data and introduction status
✅ **Docker Ready** - Production-ready Docker & Docker Compose configurations
✅ **Error Handling** - Comprehensive logging and graceful shutdown
✅ **User Rejoin Logic** - Tracks members who leave and requires re-introduction if they rejoin
✅ **Admin Commands** - `/stats`, `/markintro`, `/reset` for community management


---

## 🧠 How It Works: Technical Details

### Introduction Flow

```
1. New Member Joins
   ↓
2. Bot Detects Event + Sends Welcome DM
   - Explains the onboarding process
   - User clicks /start to begin
   ↓
3. 5-Step Guided Introduction
   - Name
   - Occupation/Title
   - Location
   - Fun Fact
   - Contribution Intent
   ↓
4. AI Validation (if GEMINI_API_KEY provided)
   - Validates all 4 fields comprehensively
   - Checks for genuine, coherent responses
   - Suggests edits if validation fails
   ↓
5. Introduction Posted to Main Group
   - Formatted message pinned to group
   - Pins for visibility
   ↓
6. Auto-Unpin After 1 Day
   - Message unpinned automatically
   - Keeps group feed clean and fresh
   ↓
7. Full Access Granted
   - User gains posting privileges
   - Can participate freely in main group
```

### Message Management

**Pinning Strategy:**
- High-quality introductions are pinned to the main group
- Pins for 24 hours for visibility
- Auto-unpinned after 1 day to keep feed fresh
- Users still retain full posting access (only the pin is removed)

### Message Blocking & Access Control

**Before Introduction:**
- User attempts to post in main group
- Bot detects and immediately deletes message
- Bot sends friendly reminder with setup instructions
- User can still post in intro channel without restrictions

**After Introduction:**
- User has full posting privileges
- No message deletion
- Status persists in database

### AI-Powered Validation

**Comprehensive Intro Validation** (if GEMINI_API_KEY set):
- Uses Google Gemini 2.5 Flash model
- Validates all 4 intro fields in a single check: occupation, location, fun fact, contribution intent
- Scores for genuineness, coherence, and reasonableness
- If validation fails, user can edit and retry
- Falls back gracefully if API fails (user's intro is accepted)

**Fallback Validation** (no API key):
- Heuristic validation ensures quality
- Checks for presence and substance of all responses
- Bot functions perfectly without AI features

### Rate Limiting for AI Features

- `/suggestintro`: Maximum 10 requests per user per day
- Prevents quota abuse and spam
- Users get clear feedback when limits are reached

### User Rejoin Logic

- **Previously Introduced**: User immediately regains access
- **Never Introduced Before**: Must complete full 5-step intro again
- **Left After Starting Intro**: Session is reset, must restart from Step 1

---

## 👥 Member Lifecycle

### First Join
- Bot sends welcome DM with onboarding details
- User completes 5-step introduction
- AI validates (if enabled)
- Introduction posted and pinned
- User gains access after completion

### Ongoing Participation
- Introduction pinned for 1 day for visibility
- Then automatically unpinned
- User maintains full group access
- Status stored in database

### Member Leaves Group
- Bot detects departure
- Automatically unpins their introduction message
- Resets their session (if they rejoin, must redo intro)
- Data preserved in database for stats

### Member Rejoins
- If previously introduced: Regains access immediately
- If never introduced before: Must complete intro again
- System gracefully handles multiple rejoin scenarios

---

## 📊 User Journey

**Rejected Introduction (AI validation fails):**
- User sees specific feedback about what needs improvement
- User can edit specific fields or retry
- Encourages quality participation from the start

**Admin Overrides:**
- Admins can manually approve users with `/markintro <username>`
- Useful for special cases or manual vouching
- `/reset <username>` allows users to redo their introduction anytime

**Statistics Tracking:**
- `/stats` shows real-time metrics
- Total users, introduction rate, pending count
- Helps admins monitor community growth

---

## � Introduction Format

Members submit introductions with **5 structured steps**:

1. **Your Name** 
   - How you'd like to be called in the community
   
2. **What You Do** 
   - Your occupation, role, background, expertise

3. **Where You're Based** 
   - Location, city, country, timezone

4. **One Fun Fact** 
   - Interesting hobby, unique experience, or skill

5. **How You Want to Contribute**
   - Skills offered, areas of interest, collaboration goals

### Example Introduction

```
📝 Introduction from Marianne

Name: Marianne  

What I do: Co-Lead of Superteam Malaysia, helping builders and researchers.

Based in: Kuala Lumpur, Malaysia

Fun fact: Built my first Solana AI trading bot on Telegram!

How I'll contribute: 
• Connecting builders with mentors
• Helping teams refine demos  
• Supporting members shipping publicly
```

### What Makes a Strong Introduction?

✅ **Authentic** - Genuine tone, real details  
✅ **Specific** - Actual location, real role/hobby  
✅ **Engaging** - Something interesting or unique  
✅ **Clear Intent** - How you'll add value to community  

---

## �🚀 Installation

See [QUICKSTART.md](QUICKSTART.md) for 5-minute setup. For details:

### Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your bot token and chat IDs

# 3. Run the bot
npm start
```

### Docker (Recommended for Production)

```bash
# 1. Configure environment
cp .env.example .env
# Edit .env with your values

# 2. Start with Docker Compose
docker-compose up -d

# 3. View logs
docker-compose logs -f telegram-bot

# 4. Stop the bot
docker-compose down
```

---

## ⚙️ Configuration

### Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `BOT_TOKEN` | Telegram bot token from @BotFather | `123456:ABC-DEF1234ghIkl` |
| `MAIN_GROUP_ID` | Chat ID of main group (where users post after intro) | `-1001234567890` |

### Optional Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `GEMINI_API_KEY` | (none) | **Highly Recommended**: Google Gemini API key for AI-powered intro validation and suggestions. Get free tier key at: https://aistudio.google.com/app/apikeys (Enables intelligent validation of all 4 intro fields + `/suggestintro` command) |
| `ADMIN_USER_ID` | (none) | Your Telegram ID for admin commands (`/stats`, `/markintro`, `/reset`). If not set, admin commands are disabled. |
| `DATABASE_PATH` | `./data/bot.db` | SQLite database location |
| `LOG_LEVEL` | `info` | Logging level: debug, info, warn, error |
| `BOT_USERNAME` | (auto-detected) | Bot's Telegram username (auto-fetched from @BotFather at startup) |

### Getting Chat IDs

When the bot runs, it logs all received messages with chat IDs:

```bash
npm start
# Send a message in your group
# Look in console for: "Chat ID: -1001234567890"
```

---

## 🎮 Commands

### User Commands

- `/start` - Initialize bot and check introduction status
- `/status` - Check your current introduction status
- `/example` - View example introductions for inspiration
- `/suggestintro` - Get an AI-polished version of your introduction (requires GEMINI_API_KEY; limited to 10/day)
- `/help` - Show all available commands

### Admin Commands (requires ADMIN_USER_ID)

- `/stats` - View onboarding statistics (total users, introduction rate, pending count)
- `/markintro <username>` - Manually mark a user as introduced (useful for manual approvals)
- `/reset <username>` - Reset a user's introduction status (allows them to redo their introduction)

---

## 📊 How It Works

### User Journey

```
New Member Joins Group
    ↓
Bot detects member, sends welcome DM
    ↓
Bot posts intro invitation in channel
    ↓
Member attempts to post in main group
    ↓
Bot blocks message + sends reminder
    ↓
Member posts in intro channel
    ↓
Bot validates introduction format
    ↓
If Valid (3+ of 4 elements):
    → User marked as introduced
    → Access granted to main group
    → Welcome message sent
    ↓
Member can now freely participate
```

### Access Control Workflow

**Before Introduction:**
- Messages in main group are automatically deleted
- User receives friendly reminder with setup instructions
- User can post in intro channel without restrictions

**After Introduction:**
- User has full participation rights
- Can post anywhere in the group
- Status persists in database

### Validation Rules

The bot uses heuristic validation checking for:
- ✅ Name, role, or professional identity
- ✅ Location-related keywords (country, city, timezone)
- ✅ Personal details or fun facts
- ✅ Contribution or collaboration intent

Currently requires **at least 3 of 4** elements. Adjust in `src/validation.js` if needed.

---

## 🗄️ Database Schema

The bot uses SQLite with **4 tables** to track users, their introduction progress, and AI-powered suggestions:

### 1. Users Table
Stores core user information and introduction status:

```sql
id                      INT PRIMARY KEY
user_id                 INT UNIQUE NOT NULL (Telegram user ID)
username                TEXT
first_name              TEXT
last_name               TEXT
is_introduced           INT DEFAULT 0 (0 or 1, boolean) -- Is user approved?
intro_channel_message_id INT                 -- Channel where intro was posted
welcome_message_id      INT                 -- Welcome message in group (deleted after intro)
intro_pinned_message_id INT                 -- Message ID of pinned intro (unpinned after 1 day)
intro_pinned_at         DATETIME            -- When intro was pinned
created_at              DATETIME            -- When user first joined
introduced_at           DATETIME            -- When intro was completed
last_checked            DATETIME            -- Last activity timestamp
```

### 2. Intro Sessions Table
Tracks the user's progression through the 5-step introduction process:

```sql
id                  INT PRIMARY KEY
user_id             INT UNIQUE NOT NULL (Telegram user ID)
current_step        INT DEFAULT 0 (0-5, which step in intro process)
name                TEXT                    -- Step 1: Name
occupation          TEXT                    -- Step 2: What they do
location            TEXT                    -- Step 3: Where based
fun_fact            TEXT                    -- Step 4: Fun fact
intro_statement     TEXT                    -- Step 5: How contribute
selected_ai_draft   TEXT                    -- Currently selected AI suggestion draft
created_at          DATETIME
updated_at          DATETIME
completed           INT DEFAULT 0 (0 or 1)
FOREIGN KEY(user_id) REFERENCES users(user_id)
```

### 3. Gemini Requests Table
Tracks AI/Gemini API requests for rate limiting and quota management:

```sql
id              INT PRIMARY KEY
user_id         INT NOT NULL (Telegram user ID)
requested_at    DATETIME DEFAULT CURRENT_TIMESTAMP -- When the request was made
FOREIGN KEY(user_id) REFERENCES users(user_id)
```

**Rate Limiting Rules:**
- Maximum 10 `/suggestintro` requests per user per day
- Helps prevent quota abuse and spam

### 4. AI Suggestions Table
Stores AI-generated introduction drafts for users to browse and select:

```sql
id              INT PRIMARY KEY
user_id         INT NOT NULL (Telegram user ID)
suggestion_text TEXT NOT NULL            -- The AI-generated suggestion
created_at      DATETIME                 -- When suggestion was generated
FOREIGN KEY(user_id) REFERENCES users(user_id)
```

**Usage:**
- Stores up to 5 recent AI suggestions per user session
- Users can browse and pick their favorite version
- Cleared when intro session completes

### Useful Database Queries

```bash
sqlite3 data/bot.db

# View all users with their intro status
SELECT user_id, username, is_introduced, introduced_at FROM users;

# Count introduced vs pending
SELECT is_introduced, COUNT(*) FROM users GROUP BY is_introduced;

# View introduction rate
SELECT 
  COUNT(*) as total_users,
  SUM(is_introduced) as introduced_users,
  ROUND(100.0 * SUM(is_introduced) / COUNT(*), 1) as intro_rate
FROM users;

# View pending introductions
SELECT * FROM intro_sessions WHERE completed = 0;

# View AI suggestion requests today (for monitoring quota usage)
SELECT user_id, COUNT(*) as requests_today
FROM gemini_requests
WHERE date(requested_at, 'localtime') = date('now', 'localtime')
GROUP BY user_id
ORDER BY requests_today DESC;

# View all AI suggestions for a user
SELECT user_id, suggestion_text, created_at FROM ai_suggestions WHERE user_id = ?;

# Check database integrity
PRAGMA integrity_check;
```

---

## 🔧 Customization

### Custom Welcome Messages

Edit `src/messages.js`:

```javascript
const WELCOME_MESSAGE = `Your custom welcome message`;
const INTRO_GUIDANCE = `Your custom intro guidance`;
```

Then restart the bot.

### Optional: AI-Powered Intro Suggestions

Enable `/suggestintro` command for polishing intros. The bot uses Google Gemini to:
- Rewrite introductions professionally
- Enhance clarity and impact
- Maintain authentic voice
- Suggest better phrasing

**Setup:**
1. Go to https://aistudio.google.com and sign in with your Google account.
2. Create API Key:
   Click "Get API Key" -> "Create API Key"
   Name your key : Telegram-onboarding-bot
   Keep project as Default Gemini Project and click "Create Key"
3. Now copy the key, there is a button to copy the key. Make sure you do not share this key with anyone as they could use it to use your quota.
4. Your key is ready to use.
5. Things to note 
   - New accounts must fill in the billing info for it to work (New users have a free 3 month trial)
   - To make sure the generative api is working, you can go to https://console.cloud.google.com/ , select the project(in our case Default Gemini Project) and search at the top for "APIs & Services". If "Generative Language API" is shown on "Enabled APIs and services", you are good to go.
   - Just in case it isn't, click the "+ enable APIs and services" and search for "Generative Language API" to enable it

### Validation & AI Features

**Enable AI-Powered Intro Validation & Suggestions:**

1. Get the Gemini API key from steps in Setup.
2. Add to `.env`: 
   ```env
   GEMINI_API_KEY=your_key_here
   ```
3. Bot will now:
   - Validate intro quality using AI at step 5
   - Enable `/suggestintro` command (10/day limit)
   - Give intelligent feedback if intro needs improvement

**Without GEMINI_API_KEY:**
- Bot uses heuristic validation (still ensures quality)
- Bot still functions perfectly
- `/suggestintro` command unavailable
- All other features work normally

**Edit Validation Rules:**

Edit `src/validation.js` if you want to customize AI validation:
- Current: Validates all 4 fields (occupation, location, fun fact, contribution)
- Can be disabled completely by removing `GEMINI_API_KEY`

---

## 🚀 Deployment

### Option 1: Docker Compose (Recommended)

```bash
docker-compose up -d
docker-compose logs -f           # View live logs
docker-compose restart           # Restart bot
docker-compose down              # Stop bot
```

### Option 2: Linux VPS / Dedicated Server

```bash
# SSH into server
ssh user@your-vps

# Clone repository
git clone https://github.com/your-org/telegram-bot
cd telegram-bot

# Setup
cp .env.example .env
nano .env  # Add your credentials

# Install globally available process manager
npm install -g pm2

# Start bot with PM2 (auto-restart on crash)
pm2 start bot.js --name "telegram-bot"
pm2 save              # Save boot config
pm2 startup          # Enable auto-start on server reboot

# View logs
pm2 logs telegram-bot
```

### Option 3: Railway.app (Easiest for Beginners)

1. Push code to GitHub
2. Go to [railway.app](https://railway.app)
3. Click "New Project" → "Deploy from GitHub"
4. Select your repository
5. Add environment variables in Railway dashboard
6. Deploy

### Option 4: Replit.com

1. Go to [replit.com](https://replit.com)
2. Click "Import from GitHub"
3. Paste repository URL
4. Create `.env` file with secrets
5. Run `npm start`

---

## 📈 Monitoring & Maintenance

### Health Check

Bot gracefully handles:
- `SIGINT` (Ctrl+C) - Proper shutdown
- `SIGTERM` (kill signal) - Clean exit
- Database errors - Logged and reported

### Log Monitoring

```bash
# View recent logs
tail -100 logs/bot.log

# Search for errors
grep -i "error" logs/bot.log

# Follow logs in real-time (during local development)
npm start 2>&1 | tee bot.log
```

### Database Maintenance

```bash
# Backup database
cp data/bot.db data/bot.db.backup.$(date +%Y%m%d_%H%M%S)

# Check database integrity
sqlite3 data/bot.db "PRAGMA integrity_check;"

# Reset all users to not-introduced (use carefully!)
sqlite3 data/bot.db "UPDATE users SET is_introduced = 0;"
```

---

## 🐛 Troubleshooting

### Bot doesn't respond or start

```bash
# 1. Check syntax
node -c bot.js

# 2. Verify token
grep BOT_TOKEN .env

# 3. Run with full error output
npm start 2>&1 | tee bot.log

# 4. Check if process is running
ps aux | grep "node bot.js"
```

### Chat IDs not working

```bash
# 1. Add bot to groups as admin
# 2. Send test message in group
# 3. Look in console for chat ID
# 4. Verify format: -1001234567890
```

### Permission denied errors

Ensure bot is **admin** with these permissions:
- ✅ Read messages
- ✅ Send messages  
- ✅ Delete messages
- ✅ (Optional) Restrict members

Set in group settings → Administrators → Bot.

### Database is locked

Only one bot instance should run at a time:

```bash
# Find running instances
ps aux | grep "node bot.js"

# Kill extra instances if needed
kill -9 <PID>
```

### sqlite3 installation fails (Mac M1/M2)

```bash
npm install --build-from-source
```

### Docker issues

```bash
# View detailed logs
docker-compose logs

# Complete rebuild
docker-compose down
docker-compose up -d --build

# Check if container is running
docker ps | grep telegram-bot
```

---

## 🔒 Security Best Practices

1. **Never commit `.env`** - Already in .gitignore, but double-check
2. **Keep bot token secret** - Treat like password, rotate if exposed
3. **Use environment variables** - Never hardcode credentials
4. **Restrict admin commands** - Only your user ID in `ADMIN_USER_ID`
5. **Regular backups** - Backup `data/bot.db` regularly
6. **Monitor logs** - Check for suspicious activity
7. **Update dependencies** - Run `npm audit` periodically

---

## 📦 Technology Stack

- **Runtime**: Node.js 16+
- **Bot Framework**: [Telegraf](https://telegraf.js.org/) 4.12
- **Database**: SQLite 3
- **Config**: dotenv (environment variables)

### Dependencies

```json
{
  "telegraf": "^4.12",
  "sqlite3": "^5.1.6",
  "dotenv": "^16.0.3"
}
```

---

## 📁 Project Structure

```
.
├── bot.js                      # Entry point - starts the bot
├── src/
│   ├── index.js               # Main OnboardingBot class
│   ├── database.js            # SQLite database operations
│   ├── ai.js                  # Google Gemini AI integration for suggestions & validation
│   ├── validation.js          # Intro format validation
│   └── messages.js            # Welcome and guidance messages
├── Dockerfile                 # Docker image configuration
├── docker-compose.yml         # Docker Compose setup
├── package.json              # Dependencies and scripts
├── .env.example              # Configuration template
├── .gitignore                # Git ignore rules
├── data/                     # Database files (created at runtime)
├── logs/                     # Application logs
├── QUICKSTART.md             # 5-minute setup guide
└── README.md                 # This file
```

---

## 🛠️ Development

### Local Development with Auto-reload

```bash
npm install -g nodemon
nodemon bot.js
```

### Run Tests

```bash
npm test
```

### Code Quality

```bash
npm run lint
```

---

## 📚 Documentation Files

- **[QUICKSTART.md](QUICKSTART.md)** - Get running in 5 minutes (start here!)
- **README.md** - Complete features and configuration (this file)
- **[.github/copilot-instructions.md](.github/copilot-instructions.md)** - Developer guidelines

---

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly in a test group
4. Submit a pull request

---

## 🎯 Roadmap

- [ ] Web dashboard for statistics
- [ ] Webhook support for production scaling
- [ ] Custom validation rules per group
- [ ] Multi-language support
- [ ] Rich intro templates with formatting
- [ ] Integration with external services
- [ ] User profile cards

---

## 📝 License

MIT License - Feel free to use and modify for your community.

---

## 🆘 Support & Help

1. **Quick issues?** → Check [QUICKSTART.md](QUICKSTART.md)
2. **Configuration?** → See this file's Configuration section
3. **Troubleshooting?** → See Troubleshooting section above
4. **Development?** → See [.github/copilot-instructions.md](.github/copilot-instructions.md)

**For help**, create an issue with:
- Error message from console
- Your configuration (without token!)
- What you were trying to do

---

## 🙏 Acknowledgments

Built for **Superteam Malaysia** to help onboard amazing community members! 🚀

---

**Version**: 1.0.0  
**Last Updated**: February 2026  
**Status**: Production Ready ✅
