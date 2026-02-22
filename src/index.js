/**
 * Main Telegram Bot Handler
 * Handles all events and business logic for the onboarding bot
 */

const { Telegraf, Markup } = require('telegraf');
const Database = require('./database');
const ai = require('./ai');
const {
  validateIntroComprehensive
} = require('./validation');
const {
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
} = require('./messages');

class OnboardingBot {
  constructor(token, config = {}) {
    this.bot = new Telegraf(token);
    this.db = new Database(config.databasePath);
    this.mainGroupId = config.mainGroupId;
    this.adminUserId = config.adminUserId;
    this.config = config;
    this.initialized = false;
    this.botUsername = null;
  }

  /**
   * Initialize the bot
   */
  async init() {
    try {
      await this.db.init();

      // Get bot username
      try {
        const me = await this.bot.telegram.getMe();
        this.botUsername = me.username;
        console.log(`🤖 Bot username: @${this.botUsername}`);
      } catch (error) {
        console.error('⚠️ Could not fetch bot username:', error.message);
      }

      // Set bot commands
      await this.bot.telegram.setMyCommands([
        { command: 'start', description: 'Start the bot' },
        { command: 'help', description: 'Show help message' },
        { command: 'status', description: 'Check your introduction status' },
        { command: 'example', description: 'View example introduction' },
        { command: 'suggestintro', description: 'Get an AI-polished suggestion for your intro' },
        { command: 'stats', description: 'Show statistics (admin only)' },
        { command: 'reset', description: 'Reset intro status (admin only)' },
        { command: 'markintro', description: 'Mark user as introduced (admin only)' }
      ]);

      this.setupMiddleware();
      this.setupHandlers();

      this.initialized = true;
      console.log('✅ Bot initialized successfully');
      console.log('\n🔧 Bot Configuration:');
      console.log(`   Main Group ID: ${this.mainGroupId}`);
      console.log(`   Admin User ID: ${this.adminUserId || 'NOT SET'}`);
    } catch (error) {
      console.error('❌ Bot initialization failed:', error);
      throw error;
    }
  }

  /**
   * Setup middleware
   */
  setupMiddleware() {
    // General middleware
    this.bot.use(async (ctx, next) => {
      try {
        await next();
      } catch (error) {
        console.error('❌ Error:', error);
        try {
          await ctx.reply('❌ An error occurred. Please try again later.');
        } catch (e) {
          console.error('Error sending error message:', e);
        }
      }
    });
  }

  /**
   * Setup all event handlers
   */
  setupHandlers() {
    console.log('📡 Setting up event handlers...');

    // Command handlers (MUST be registered FIRST before message handler)
    this.bot.command('start', this.handleStart.bind(this));
    this.bot.command('help', this.handleHelp.bind(this));
    this.bot.command('status', this.handleStatus.bind(this));
    this.bot.command('example', this.handleExample.bind(this));
    this.bot.command('suggestintro', this.handleSuggestIntro.bind(this));
    this.bot.command('stats', this.handleStats.bind(this));
    this.bot.command('reset', this.handleReset.bind(this));
    this.bot.command('markintro', this.handleMarkIntro.bind(this));
    this.bot.command('confirm', this.handleConfirm.bind(this));
    this.bot.command('edit', this.handleEdit.bind(this));
    console.log('   ✅ Commands registered (start, help, status, etc)');

    // New member detection
    this.bot.on('new_chat_members', this.handleNewMembers.bind(this));
    console.log('   ✅ new_chat_members handler registered');

    // Member left
    this.bot.on('left_chat_member', this.handleMemberLeft.bind(this));
    console.log('   ✅ left_chat_member handler registered');

    // Message handlers (register AFTER commands so they don't intercept)
    this.bot.on('message', this.handleMessage.bind(this));
    console.log('   ✅ message handler registered');

    // Callback queries for inline buttons
    this.bot.action('view_example', this.handleViewExample.bind(this));
    this.bot.action('view_intro', this.handleViewStatus.bind(this));
    this.bot.action('open_intro_channel', this.handleOpenIntroChannel.bind(this));
    this.bot.action('start_intro', this.handleStartIntro.bind(this));
    this.bot.action('confirm_intro', this.handleConfirmIntroButton.bind(this));
    this.bot.action('edit_intro', this.handleEditIntroButton.bind(this));
    this.bot.action('polish_intro', this.handlePolishIntroButton.bind(this));
    this.bot.action('regenerate_intro', this.handleRegenerateIntroButton.bind(this));
    this.bot.action('view_ai_drafts', this.handleViewAIDrafts.bind(this));
    this.bot.action(/^pick_ai_draft_(\d+)$/, this.handlePickAIDraft.bind(this));
  }

  /**
   * Schedule unpinning of introduction message after 1 day
   */
  scheduleUnpinMessage(userId, messageId) {
    // 1 day = 86400000 milliseconds
    const delay = 24 * 60 * 60 * 1000;
    
    setTimeout(async () => {
      try {
        console.log(`⏰ Unpinning introduction message (${messageId}) for user ${userId} after 1 day`);
        await this.bot.telegram.unpinChatMessage(this.mainGroupId, messageId);
        console.log(`✅ Successfully unpinned message ${messageId}`);
        
        // Clear the pinned message record
        await this.db.clearPinnedIntroMessage(userId);
      } catch (error) {
        console.log(`⚠️ Could not unpin message ${messageId}: ${error.message}`);
      }
    }, delay);
  }

  /**
   * Handle new members joining the group
   */
  async handleNewMembers(ctx) {
    try {
      console.log('\n\n=== 🔔 NEW MEMBERS EVENT DETECTED ===');
      const newMembers = ctx.message.new_chat_members;
      console.log(`📊 Number of new members: ${newMembers.length}`);
      console.log(`📍 Chat: ${ctx.chat.title} (ID: ${ctx.chat.id})`);
      console.log(`🔍 Main Group ID configured: ${this.mainGroupId}`);

      for (const member of newMembers) {
        console.log(`👤 Processing member: ${member.first_name} (@${member.username}) - Bot: ${member.is_bot}`);

        // Skip bot accounts
        if (member.is_bot) {
          console.log(`⏭️  Skipping bot account`);
          continue;
        }

        const userId = member.id;

        // Check if user already exists
        const existing = await this.db.getUser(userId);

        if (!existing) {
          // Add NEW user to database
          await this.db.addUser(userId, {
            username: member.username,
            first_name: member.first_name,
            last_name: member.last_name
          });

          // Create intro session
          await this.db.getOrCreateIntroSession(userId);

          console.log(`📌 New member added to DB: ${member.first_name} (@${member.username})`);
        } else if (!existing.is_introduced) {
          // User rejoined WITHOUT completing intro - reset their session
          console.log(`🔄 User ${member.first_name} rejoining (previously not introduced) - resetting session`);
          await this.db.resetIntroSession(userId);
          await this.db.markUserAsNotIntroduced(userId);
        } else {
          // User already introduced - no need to restrict
          console.log(`✅ User ${member.first_name} already introduced, allowing full access`);
          // Unrestrict their permissions
          try {
            await ctx.restrictChatMember(userId, {
              can_send_messages: true,
              can_send_media_messages: true,
              can_send_polls: true,
              can_send_other_messages: true,
              can_add_web_page_previews: true,
              can_change_info: false,
              can_invite_users: false,
              can_pin_messages: false
            });
            console.log(`🔓 Unrestricted permissions for returning introduced user ${userId}`);
          } catch (error) {
            console.log('Could not unrestrict permissions:', error.message);
          }
          continue; // Skip sending DM and restricting for already-introduced users
        }

        // Check if user is the group owner or creator by querying chat member status
        let isCreator = false;
        let isAdmin = false;
        try {
          const chatMember = await ctx.telegram.getChatMember(ctx.chat.id, userId);
          isCreator = chatMember.status === 'creator';
          isAdmin = chatMember.status === 'administrator';
        } catch (error) {
          console.log(`Could not check member status: ${error.message}`);
        }

        const isBotAdmin = this.adminUserId && userId === this.adminUserId;

        // Don't restrict group owner, admin, or bot admin
        if (!isCreator && !isAdmin && !isBotAdmin) {
          // Send welcome message in the GROUP directing them to start a private chat with the bot
          try {
            console.log(`📢 Sending welcome message in group for new user ${userId}...`);

            const welcomeMessage = `👋 Welcome to the group, @${member.username}!\n\nTo gain full access to all discussions, please click the button below to start your introduction.`;

            // Use URL button to open private chat with bot (bypasses initial message restriction)
            const inlineKeyboard = Markup.inlineKeyboard([
              [Markup.button.url('💬 Start Introduction', `https://t.me/${this.botUsername}?start=intro`)]
            ]);

            const sentMessage = await ctx.telegram.sendMessage(
              ctx.chat.id,
              welcomeMessage,
              {
                parse_mode: 'HTML',
                ...inlineKeyboard
              }
            );

            // Store the welcome message ID for later deletion
            await this.db.storeWelcomeMessageId(userId, sentMessage.message_id);

            console.log(`✅ Welcome message sent in group for ${member.first_name} (message_id: ${sentMessage.message_id})`);
          } catch (error) {
            console.log(`❌ Failed to send welcome message in group: ${error.message}`);
          }

          // Restrict permissions for non-introduced members (NEW or REJOINING)
          try {
            await ctx.restrictChatMember(userId, {
              can_send_messages: false,          // Block all messages until intro complete
              can_send_media_messages: false,
              can_send_polls: false,
              can_send_other_messages: false,
              can_add_web_page_previews: false,
              can_change_info: false,
              can_invite_users: false,
              can_pin_messages: false
            });
            console.log(`🔒 Restricted permissions for user ${userId} - cannot send messages`);
          } catch (error) {
            console.log('❌ Could not restrict user permissions:', error.message);
          }
        } else {
          console.log(`⏭️  Skipping restrictions for owner/admin ${member.first_name}`);
        }
      }
      console.log('\n=== 🔔 NEW MEMBERS PROCESSING COMPLETE ===\n');
    } catch (error) {
      console.error('❌ Error handling new members:', error);
    }
  }

  /**
   * Handle member leaving the group
   */
  async handleMemberLeft(ctx) {
    try {
      const leftMember = ctx.message.left_chat_member;
      const userId = leftMember.id;
      console.log(`👋 Member left: ${leftMember.first_name} (${userId})`);

      // Delete welcome message if it exists
      try {
        const welcomeMessageId = await this.db.getWelcomeMessageId(userId);
        if (welcomeMessageId) {
          try {
            await this.bot.telegram.deleteMessage(this.mainGroupId, welcomeMessageId);
            console.log(`✅ Deleted welcome message (${welcomeMessageId}) for departing member ${userId}`);
            await this.db.clearWelcomeMessageId(userId);
          } catch (deleteErr) {
            console.log(`⚠️ Could not delete welcome message: ${deleteErr.message}`);
          }
        }
      } catch (error) {
        console.log(`⚠️ Error retrieving welcome message ID: ${error.message}`);
      }

      // Unpin their introduction message if it exists
      try {
        const pinnedMessage = await this.db.getPinnedIntroMessage(userId);
        if (pinnedMessage && pinnedMessage.messageId) {
          try {
            await this.bot.telegram.unpinChatMessage(this.mainGroupId, pinnedMessage.messageId);
            console.log(`✅ Unpinned introduction message (${pinnedMessage.messageId}) for departing member ${userId}`);
            
            // Delete the introduction message from the group
            try {
              await this.bot.telegram.deleteMessage(this.mainGroupId, pinnedMessage.messageId);
              console.log(`✅ Deleted introduction message (${pinnedMessage.messageId}) for departing member ${userId}`);
            } catch (deleteErr) {
              console.log(`⚠️ Could not delete introduction message: ${deleteErr.message}`);
            }
            
            await this.db.clearPinnedIntroMessage(userId);
          } catch (unpinErr) {
            console.log(`⚠️ Could not unpin introduction message: ${unpinErr.message}`);
          }
        }
      } catch (error) {
        console.log(`⚠️ Error retrieving pinned message: ${error.message}`);
      }

      // Reset their introduction status for when they rejoin
      const user = await this.db.getUser(userId);
      if (user) {
        await this.db.markUserAsNotIntroduced(userId);
        await this.db.resetIntroSession(userId);
        console.log(`🔄 Reset introduction status for ${leftMember.first_name} - will need to re-introduce if they rejoin`);
      }
    } catch (error) {
      console.error('Error handling member left:', error);
    }
  }

  /**
   * Handle all messages
   */
  async handleMessage(ctx) {
    try {
      const userId = ctx.from.id;
      const chatId = ctx.chat.id;
      const messageText = ctx.message.text || '';

      // Handle DM messages (private conversation)
      if (ctx.chat.type === 'private') {
        console.log(`\n💬 DM received from ${ctx.from.first_name} (ID: ${userId})`);
        return await this.handleDMMessage(ctx, userId, messageText);
      }

      // Only process group messages
      if (ctx.chat.type !== 'group' && ctx.chat.type !== 'supergroup') {
        console.log(`\n⏭️  Ignoring message from chat type: ${ctx.chat.type}`);
        return;
      }

      // Log all messages for debugging
      console.log(`\n\n📨 GROUP MESSAGE received:`);
      console.log(`   From: ${ctx.from.first_name} (ID: ${userId})`);
      console.log(`   Chat: ${ctx.chat.title} (ID: ${chatId})`);
      console.log(`   Main Group ID configured: ${this.mainGroupId}`);
      console.log(`   Message: "${messageText}"`);

      // Check if in main group
      if (chatId === this.mainGroupId) {
        console.log(`   ✅ Message is in MAIN GROUP`);
        return await this.handleMainGroupMessage(ctx, userId, messageText);
      }

      console.log(`   ⚠️ Unknown chat ID - not in configured MAIN_GROUP_ID`);
    } catch (error) {
      console.error('❌ Error handling message:', error);
    }
  }


  /**
   * Handle messages in the main group
   */
  async handleMainGroupMessage(ctx, userId, messageText) {
    try {
      // Skip bot messages and commands
      if (ctx.from.is_bot || messageText?.startsWith('/')) {
        return;
      }

      // Check if user is introduced
      const isIntroduced = await this.db.isUserIntroduced(userId);

      // Check if user is admin or creator by querying chat member status
      let isAdmin = false;
      let isCreator = false;
      try {
        const chatMember = await ctx.telegram.getChatMember(ctx.chat.id, userId);
        isAdmin = chatMember.status === 'administrator';
        isCreator = chatMember.status === 'creator';
        console.log(`   Member status: ${chatMember.status}`);
      } catch (error) {
        console.log(`   Could not get chat member status: ${error.message}`);
      }

      // Check if user is the bot admin
      const isBotAdmin = this.adminUserId && userId === this.adminUserId;

      if (!isIntroduced && !isAdmin && !isCreator && !isBotAdmin) {
        // Delete the message in the group
        try {
          await ctx.deleteMessage();
          console.log(`🗑️ Deleted message from non-introduced user ${userId}`);
        } catch (error) {
          console.log('Could not delete message:', error.message);
        }

        // Send reminder DM
        try {
          const dmMessage = `⛔ *Oops!* You can only post in the main group after completing your introduction.\n\nDon't worry, it's quick! 👇\n\nClick the button below or type /start to begin your introduction:`;

          await ctx.telegram.sendMessage(
            userId,
            dmMessage,
            {
              parse_mode: 'HTML',
              ...Markup.inlineKeyboard([
                [Markup.button.callback('✨ Start Introduction', 'start_intro')]
              ])
            }
          );

          console.log(`📨 Sent intro reminder DM to user ${userId}`);
        } catch (error) {
          console.log('Could not send DM to user:', error.message);
        }
      } else {
        console.log(`   ✅ Message allowed - is_introduced: ${isIntroduced}, is_admin: ${isAdmin}, is_creator: ${isCreator}, is_bot_admin: ${isBotAdmin}`);
      }
    } catch (error) {
      console.error('Error handling main group message:', error);
    }
  }

  /**
   * Handle /start command
   */
  async handleStart(ctx) {
    try {
      console.log(`\n🚀 /start command received from ${ctx.from.first_name} (${ctx.from.id})`);
      console.log(`   Chat type: ${ctx.chat.type}`);
      const userId = ctx.from.id;

      // If used in a group, show status
      if (ctx.chat.type === 'group' || ctx.chat.type === 'supergroup') {
        const user = await this.db.getUser(userId);
        if (user && user.is_introduced) {
          await ctx.reply('✅ You\'ve already introduced yourself! Continue chatting!');
        } else {
          await ctx.reply('📝 Check your DMs to complete your introduction!');
        }
        return;
      }

      // In DM: Start the intro flow
      const user = await this.db.getUser(userId);

      if (!user) {
        // User hasn't joined group yet
        await ctx.reply('👋 Welcome! Please join our community first, then I can help you with your introduction.');
        return;
      }

      if (user.is_introduced) {
        // User already introduced - silently ignore
        console.log(`ℹ️ User ${userId} already introduced, ignoring /start`);
        return;
      }

      // Start intro flow
      const session = await this.db.getOrCreateIntroSession(userId);

      if (session.completed) {
        await ctx.reply('✅ You\'ve already completed your introduction!');
        return;
      }

      // Start with step 1
      await this.db.updateIntroStep(userId, 1);

      // Send the welcome message first
      await ctx.reply(START_MESSAGE, { parse_mode: 'HTML' });

      // Now send the first step
      await ctx.reply(INTRO_STEP_1_PROMPT, { parse_mode: 'HTML' });

    } catch (error) {
      console.error('Error in /start command:', error);
      await ctx.reply('❌ An error occurred');
    }
  }

  /**
   * Handle /help command
   */
  async handleHelp(ctx) {
    try {
      console.log(`\n📞 /help command received from ${ctx.from.first_name} (${ctx.from.id})`);
      console.log(`   Chat type: ${ctx.chat.type}`);
      await ctx.reply(ADMIN_HELP_MESSAGE, { parse_mode: 'HTML' });
      console.log(`   ✅ Help message sent`);
    } catch (error) {
      console.error('Error in /help command:', error);
      await ctx.reply('❌ An error occurred');
    }
  }

  /**
   * Handle /status command
   */
  async handleStatus(ctx) {
    try {
      const userId = ctx.from.id;
      const user = await this.db.getUser(userId);

      if (!user) {
        await ctx.reply('❓ You haven\'t joined the group yet.');
        return;
      }

      if (user.is_introduced) {
        await ctx.reply(
          '✅ *Great!* You\'ve already introduced yourself.\n\nYou can now participate in all group discussions! 🎉',
          { parse_mode: 'HTML' }
        );
      } else {
        await ctx.reply(
          '⏳ *Intro Status: Pending*\n\nYou haven\'t completed your introduction yet.\n\nStart your introduction by typing /start or clicking the button in your DM.\n\nNeed inspiration? Use /example',
          { parse_mode: 'HTML' }
        );
      }
    } catch (error) {
      console.error('Error in /status command:', error);
      await ctx.reply('❌ An error occurred');
    }
  }

  /**
   * Handle /example command
   */
  async handleExample(ctx) {
    try {
      await ctx.reply(EXAMPLE_INTRO, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in /example command:', error);
      await ctx.reply('❌ An error occurred');
    }
  }

  /**
   * Handle /suggestintro command — generate a polished intro using AI
   */
  async handleSuggestIntro(ctx) {
    try {
      const userId = ctx.from.id;
      console.log(`🤖 [AI_LIMIT] /suggestintro requested by user ${userId}`);

      const usageBefore = await this.db.getGeminiRequestsCountToday(userId);
      console.log(`🤖 [AI_LIMIT] user ${userId} daily AI usage: ${usageBefore}/10`);

      const session = await this.db.getIntroSession(userId);
      if (!session) {
        console.log(`🤖 [AI_LIMIT] blocked: no intro session for user ${userId}`);
        await ctx.reply('❌ No intro session found. Start with /start to provide your details.');
        return;
      }

      // Ensure at least some fields exist to build a suggestion
      if (!session.name || !session.occupation) {
        console.log(`🤖 [AI_LIMIT] blocked: incomplete fields for user ${userId} (name=${Boolean(session.name)}, occupation=${Boolean(session.occupation)})`);
        await ctx.reply('ℹ️ Please complete at least your name and occupation first. Use /start to continue your intro.');
        return;
      }

      // Daily limit: max 10 per user per calendar day
      const todayCount = usageBefore;
      console.log(`🤖 [AI_LIMIT] daily check for user ${userId}: todayCount=${todayCount}, limit=10`);
      if (todayCount >= 10) {
        console.log(`🤖 [AI_LIMIT] blocked by daily limit for user ${userId}`);
        await ctx.reply('🚫 You have reached the daily limit of 10 AI suggestions. Please try again tomorrow.');
        return;
      }

      // record the request before calling the API (counts even if Gemini fails)
      await this.db.recordGeminiRequest(userId);
      console.log(`🤖 [AI_LIMIT] recorded request for user ${userId}: newTodayCount≈${todayCount + 1}`);

      await ctx.reply('🤖 Generating a polished intro for you...');

      const suggestion = await ai.suggestIntro(session);
      console.log(`🤖 [AI_LIMIT] generation completed for user ${userId}`);
      await this.db.storeAISuggestion(userId, suggestion);
      await this.db.updateIntroSession(userId, 'selected_ai_draft', suggestion);
      console.log(`🤖 [AI_LIMIT] stored AI draft for user ${userId}`);

      const replyText = `✨ *AI Suggestion for your intro:*

${suggestion}

If you like it, send /confirm to post it. Or use /edit to change.`;

      await ctx.reply(replyText, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('✅ Confirm', 'confirm_intro'),
            Markup.button.callback('✏️ Edit', 'edit_intro')
          ],
          [Markup.button.callback('🔁 Regenerate', 'regenerate_intro')],
          [Markup.button.callback('📚 Previous Drafts', 'view_ai_drafts')]
        ])
      });
    } catch (error) {
      console.error('Error in /suggestintro:', error);
      await ctx.reply('❌ An error occurred while generating suggestion.');
    }
  }

  /**
   * Handle /stats command (admin only)
   */
  async handleStats(ctx) {
    try {
      if (ctx.from.id !== this.adminUserId) {
        await ctx.reply('🔒 This command is available to admins only');
        return;
      }

      const stats = await this.db.getStats();
      const successRate = stats.total_users > 0
        ? ((stats.introduced_users / stats.total_users) * 100).toFixed(1)
        : 0;

      const response = `
📊 *Onboarding Statistics*

Total Users: ${stats.total_users || 0}
✅ Introduced: ${stats.introduced_users || 0}
⏳ Pending: ${stats.pending_users || 0}

Success Rate: ${successRate}%`;

      await ctx.reply(response, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in /stats command:', error);
      await ctx.reply('❌ An error occurred');
    }
  }

  /**
   * Handle /reset command (admin only)
   */
  async handleReset(ctx) {
    try {
      if (ctx.from.id !== this.adminUserId) {
        await ctx.reply('🔒 This command is available to admins only');
        return;
      }

      const args = ctx.message.text.split(' ').slice(1);
      if (args.length === 0) {
        await ctx.reply('Usage: /reset <username>');
        return;
      }

      let username = args[0];
      // Remove @ symbol if provided
      if (username.startsWith('@')) {
        username = username.substring(1);
      }

      // Look up user by username
      const user = await this.db.getUserByUsername(username);
      if (!user) {
        await ctx.reply(`❌ User @${username} not found in the database`);
        return;
      }

      const userId = user.user_id;

      await this.db.markUserAsNotIntroduced(userId);
      await ctx.reply(`✅ Reset intro status for @${username}`);
    } catch (error) {
      console.error('Error in /reset command:', error);
      await ctx.reply('❌ An error occurred');
    }
  }

  /**
   * Handle /markintro command (admin only)
   */
  async handleMarkIntro(ctx) {
    try {
      if (ctx.from.id !== this.adminUserId) {
        await ctx.reply('🔒 This command is available to admins only');
        return;
      }

      const args = ctx.message.text.split(' ').slice(1);
      if (args.length === 0) {
        await ctx.reply('Usage: /markintro <username>');
        return;
      }

      let username = args[0];
      // Remove @ symbol if provided
      if (username.startsWith('@')) {
        username = username.substring(1);
      }

      // Look up user by username
      const user = await this.db.getUserByUsername(username);
      if (!user) {
        await ctx.reply(`❌ User @${username} not found in the database`);
        return;
      }

      const userId = user.user_id;

      await this.db.markUserAsIntroduced(userId, 0);

      // Delete welcome message from the group
      try {
        const welcomeMessageId = await this.db.getWelcomeMessageId(userId);
        if (welcomeMessageId) {
          try {
            await this.bot.telegram.deleteMessage(this.mainGroupId, welcomeMessageId);
            console.log(`✅ Deleted welcome message (${welcomeMessageId}) for user ${userId}`);
            await this.db.clearWelcomeMessageId(userId);
          } catch (deleteErr) {
            console.log(`⚠️ Could not delete welcome message: ${deleteErr.message}`);
          }
        }
      } catch (error) {
        console.log(`⚠️ Error retrieving welcome message ID: ${error.message}`);
      }

      // Unrestrict user permissions in main group
      try {
        await this.bot.telegram.restrictChatMember(
          this.mainGroupId,
          userId,
          {
            can_send_messages: true,
            can_send_media_messages: true,
            can_send_polls: true,
            can_send_other_messages: true,
            can_add_web_page_previews: true
          }
        );
        await ctx.reply(`✅ Marked @${username} as introduced and granted posting permissions`);
      } catch (error) {
        console.error('Error updating permissions:', error.message);
        await ctx.reply(`✅ Marked @${username} as introduced (but could not update group permissions)`);
      }
    } catch (error) {
      console.error('Error in /markintro command:', error);
      await ctx.reply('❌ An error occurred');
    }
  }

  /**
   * Handle view example button
   */
  async handleViewExample(ctx) {
    try {
      await ctx.reply(EXAMPLE_INTRO, { parse_mode: 'HTML' });
      await ctx.answerCbQuery();
    } catch (error) {
      console.error('Error in view example:', error);
    }
  }

  /**
   * Handle view status button
   */
  async handleViewStatus(ctx) {
    try {
      await ctx.reply('Use /status to check your introduction status', {
        parse_mode: 'HTML'
      });
      await ctx.answerCbQuery();
    } catch (error) {
      console.error('Error in view status:', error);
    }
  }

  /**
   * Handle open intro channel button
   */
  async handleOpenIntroChannel(ctx) {
    try {
      await ctx.answerCbQuery('📝 Please open the intro channel from the group menu', true);

      // Send a helpful message
      await ctx.reply(
        `📝 *How to find the intro channel:*\n\n` +
        `1. Go back to the group\n` +
        `2. Look for the **intro** or **introductions** channel in the list\n` +
        `3. Tap on it\n` +
        `4. Share your introduction!\n\n` +
        `*Remember to include:*\n` +
        `• Who you are & what you do\n` +
        `• Where you're based\n` +
        `• One fun fact\n` +
        `• How you want to contribute`,
        { parse_mode: 'HTML' }
      );
    } catch (error) {
      console.error('Error in open intro channel:', error);
    }
  }

  /**
   * Handle "Start Introduction" button click
   */
  async handleStartIntro(ctx) {
    try {
      const userId = ctx.from.id;

      // Check if user exists
      const user = await this.db.getUser(userId);
      if (!user) {
        await ctx.answerCbQuery('❌ You must join the group first!', true);
        return;
      }

      // Check if already introduced - silently ignore
      if (user.is_introduced) {
        await ctx.answerCbQuery();
        console.log(`ℹ️ User ${userId} already introduced, ignoring start_intro button`);
        return;
      }

      // Start the intro flow
      const session = await this.db.getOrCreateIntroSession(userId);
      await this.db.updateIntroStep(userId, 1);

      await ctx.answerCbQuery();

      // Send messages directly to user's private chat (not group)
      await ctx.telegram.sendMessage(
        userId,
        START_MESSAGE,
        { parse_mode: 'HTML' }
      );

      // Now send the first step to user's private chat
      await ctx.telegram.sendMessage(userId, INTRO_STEP_1_PROMPT, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in handleStartIntro:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Handle DM messages for intro conversation
   */
  async handleDMMessage(ctx, userId, messageText) {
    try {
      // Skip empty messages
      if (!messageText || messageText.trim().length === 0) {
        return;
      }

      // Skip command messages (they're handled by command handlers)
      if (messageText.startsWith('/')) {
        return;
      }

      // Get user's current intro session
      const session = await this.db.getIntroSession(userId);

      if (!session || session.current_step === 0) {
        // User hasn't started intro
        await ctx.reply(START_MESSAGE, {
          parse_mode: 'HTML',
          ...Markup.inlineKeyboard([
            [Markup.button.callback('✨ Start Introduction', 'start_intro')]
          ])
        });
        return;
      }

      // If already completed
      if (session.completed) {
        await ctx.reply('✅ You\'ve already completed your introduction!');
        return;
      }

      // Route to appropriate step handler
      await this.handleIntroStep(ctx, userId, session.current_step, messageText);
    } catch (error) {
      console.error('Error handling DM:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Handle each step of the intro conversation
   */
  async handleIntroStep(ctx, userId, step, response) {
    try {
      const trimmedResponse = response.trim();

      switch (step) {
        case 1: // Name
          return await this.handleIntroStep1(ctx, userId, trimmedResponse);
        case 2: // Occupation
          return await this.handleIntroStep2(ctx, userId, trimmedResponse);
        case 3: // Location
          return await this.handleIntroStep3(ctx, userId, trimmedResponse);
        case 4: // Fun fact
          return await this.handleIntroStep4(ctx, userId, trimmedResponse);
        case 5: // Intro statement
          return await this.handleIntroStep5(ctx, userId, trimmedResponse);
        default:
          await ctx.reply('❌ An error occurred with your session. Please type /start to restart.');
      }
    } catch (error) {
      console.error('Error in handleIntroStep:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Step 1: Name handling (no validation)
   */
  async handleIntroStep1(ctx, userId, name) {
    try {
      // Store name and move to step 2
      await this.db.updateIntroSession(userId, 'name', name);
      await this.db.updateIntroStep(userId, 2);

      await ctx.reply('✅ Great! Name noted.', { parse_mode: 'HTML' });
      await ctx.reply(INTRO_STEP_2_PROMPT, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in step 1:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Step 2: Occupation handling (no validation)
   */
  async handleIntroStep2(ctx, userId, occupation) {
    try {
      // Store occupation and move to step 3
      await this.db.updateIntroSession(userId, 'occupation', occupation);
      await this.db.updateIntroStep(userId, 3);

      await ctx.reply('✅ Got it!', { parse_mode: 'HTML' });
      await ctx.reply(INTRO_STEP_3_PROMPT, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in step 2:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Step 3: Location handling (no validation)
   */
  async handleIntroStep3(ctx, userId, location) {
    try {
      // Store location and move to step 4
      await this.db.updateIntroSession(userId, 'location', location);
      await this.db.updateIntroStep(userId, 4);

      await ctx.reply('✅ Perfect!', { parse_mode: 'HTML' });
      await ctx.reply(INTRO_STEP_4_PROMPT, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in step 3:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Step 4: Fun fact handling (no validation)
   */
  async handleIntroStep4(ctx, userId, funFact) {
    try {
      // Store fun fact and move to step 5
      await this.db.updateIntroSession(userId, 'fun_fact', funFact);
      await this.db.updateIntroStep(userId, 5);

      await ctx.reply('✅ Cool!', { parse_mode: 'HTML' });
      await ctx.reply(INTRO_STEP_5_PROMPT, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in step 4:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Step 5: Contribution statement + comprehensive AI validation of all 4 fields
   */
  async handleIntroStep5(ctx, userId, introStatement) {
    try {
      // Store contribution statement temporarily
      await this.db.updateIntroSession(userId, 'intro_statement', introStatement);

      // Get full session data
      const session = await this.db.getIntroSession(userId);

      // Do comprehensive AI validation of all 4 fields (occupation, location, fun_fact, intro_statement)
      const validation = await validateIntroComprehensive(
        session.occupation,
        session.location,
        session.fun_fact,
        session.intro_statement
      );

      if (!validation.isValid) {
        // If validation fails, show error and ask user to try again
        await ctx.reply(`❌ *Information Review Failed*\n\n${validation.feedback}\n\nPlease try again or use /edit to modify your information.`, {
          parse_mode: 'HTML',
          ...Markup.inlineKeyboard([
            [Markup.button.callback('✏️ Edit Information', 'edit_intro')]
          ])
        });
        return;
      }

      // Show confirmation with validated information
      const confirmationMessage = INTRO_CONFIRMATION(
        session.name,
        session.occupation,
        session.location,
        session.fun_fact,
        session.intro_statement
      );

      await ctx.reply(confirmationMessage, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('✅ Confirm', 'confirm_intro'),
            Markup.button.callback('🔄 Restart', 'edit_intro')
          ],
          [
            Markup.button.callback('✨ AI Polish', 'polish_intro')
          ]
        ])
      });
    } catch (error) {
      console.error('Error in step 5:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Handle AI Polish button click
   */
  async handlePolishIntroButton(ctx) {
    try {
      const userId = ctx.from.id;
      console.log(`🤖 [AI_LIMIT] polish button requested by user ${userId}`);
      const usageCount = await this.db.getGeminiRequestsCountToday(userId);
      console.log(`🤖 [AI_LIMIT] user ${userId} daily AI usage: ${usageCount}/10`);

      if (usageCount >= 10) {
        console.log(`🤖 [AI_LIMIT] blocked by daily limit for user ${userId} in polish handler`);
        await ctx.answerCbQuery('🚫 Daily AI limit reached (10/10)', true);
        await ctx.reply('🚫 You have reached the daily limit of 10 AI suggestions. Please try again tomorrow.');
        return;
      }

      const session = await this.db.getIntroSession(userId);

      if (!session) {
        await ctx.answerCbQuery('❌ No pending introduction found', true);
        return;
      }

      if (!session.name || !session.occupation) {
        await ctx.answerCbQuery('❌ Please complete your name and occupation first', true);
        return;
      }

      await ctx.answerCbQuery('🤖 Generating polished intro...');
      // remove buttons from the previous message so old buttons can't be used
      try {
        await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
      } catch (e) {
        // ignore if message cannot be edited
      }

      await ctx.reply('🤖 Generating a polished intro for you...', { parse_mode: 'HTML' });

      // record this AI usage so daily count reflects button-triggered generations too
      await this.db.recordGeminiRequest(userId);
      console.log(`🤖 [AI_LIMIT] recorded polish request for user ${userId}: newTodayCount≈${usageCount + 1}`);

      const suggestion = await ai.suggestIntro(session);
      await this.db.storeAISuggestion(userId, suggestion);
      await this.db.updateIntroSession(userId, 'selected_ai_draft', suggestion);
      console.log(`🤖 [AI_LIMIT] stored AI draft for user ${userId} from polish`);

      const replyText = `✨ *AI-Polished Introduction:*\n\n${suggestion}\n\nUse this as your final intro. Click Restart to redo your answers, or Regenerate for another version.`;

      await ctx.reply(replyText, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('✅ Confirm', 'confirm_intro'),
            Markup.button.callback('🔄 Restart', 'edit_intro')
          ],
          [Markup.button.callback('🔁 Regenerate', 'regenerate_intro')],
          [Markup.button.callback('📚 Previous Drafts', 'view_ai_drafts')]
        ])
      });
    } catch (error) {
      console.error('Error in handlePolishIntroButton:', error);
      await ctx.answerCbQuery('❌ Error generating suggestion', true);
    }
  }

  // new regenerate handler
  async handleRegenerateIntroButton(ctx) {
    try {
      const userId = ctx.from.id;
      console.log(`🤖 [AI_LIMIT] regenerate button requested by user ${userId}`);
      const usageCount = await this.db.getGeminiRequestsCountToday(userId);
      console.log(`🤖 [AI_LIMIT] user ${userId} daily AI usage: ${usageCount}/10`);

      if (usageCount >= 10) {
        console.log(`🤖 [AI_LIMIT] blocked by daily limit for user ${userId} in regenerate handler`);
        await ctx.answerCbQuery('🚫 Daily AI limit reached (10/10)', true);
        await ctx.reply('🚫 You have reached the daily limit of 10 AI suggestions. Please try again tomorrow.');
        return;
      }

      const session = await this.db.getIntroSession(userId);

      if (!session) {
        await ctx.answerCbQuery('❌ No pending introduction found', true);
        return;
      }

      if (!session.name || !session.occupation) {
        await ctx.answerCbQuery('❌ Please complete your name and occupation first', true);
        return;
      }

      await ctx.answerCbQuery('🤖 Regenerating intro...');
      // remove buttons from the previous message so old buttons can't be used
      try {
        await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
      } catch (e) {
        // ignore if message cannot be edited
      }

      await ctx.reply('🤖 Regenerating a polished intro for you...', { parse_mode: 'HTML' });

      // record this AI usage so daily count reflects button-triggered generations too
      await this.db.recordGeminiRequest(userId);
      console.log(`🤖 [AI_LIMIT] recorded regenerate request for user ${userId}: newTodayCount≈${usageCount + 1}`);

      const suggestion = await ai.suggestIntro(session);
      await this.db.storeAISuggestion(userId, suggestion);
      await this.db.updateIntroSession(userId, 'selected_ai_draft', suggestion);
      console.log(`🤖 [AI_LIMIT] stored AI draft for user ${userId} from regenerate`);

      const replyText = `✨ *AI-Generated Introduction:*\n\n${suggestion}\n\nUse this as your final intro. Click Restart to redo your answers, or Regenerate again for another version.`;

      await ctx.reply(replyText, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('✅ Confirm', 'confirm_intro'),
            Markup.button.callback('🔄 Restart', 'edit_intro')
          ],
          [Markup.button.callback('🔁 Regenerate', 'regenerate_intro')],
          [Markup.button.callback('📚 Previous Drafts', 'view_ai_drafts')]
        ])
      });
    } catch (error) {
      console.error('Error in handleRegenerateIntroButton:', error);
      await ctx.answerCbQuery('❌ Error generating suggestion', true);
    }
  }

  /**
   * Show previously generated AI drafts for current intro session
   */
  async handleViewAIDrafts(ctx) {
    try {
      const userId = ctx.from.id;
      const session = await this.db.getIntroSession(userId);

      if (!session || session.current_step === 0 || session.completed) {
        await ctx.answerCbQuery('❌ No active intro session', true);
        return;
      }

      const drafts = await this.db.getRecentAISuggestions(userId, 8);
      if (!drafts || drafts.length === 0) {
        await ctx.answerCbQuery('ℹ️ No previous drafts yet', true);
        return;
      }

      await ctx.answerCbQuery();

      // remove buttons from the previous message so old buttons can't be used
      try {
        await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
      } catch (e) {
        // ignore if message cannot be edited
      }

      const keyboard = drafts.map((draft, idx) => [
        Markup.button.callback(`📝 Draft ${idx + 1} of ${drafts.length}`, `pick_ai_draft_${draft.id}`)
      ]);

      await ctx.reply('📚 *Previous AI drafts (this session only)*\n\nPick one to view again:', {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard(keyboard)
      });
    } catch (error) {
      console.error('Error in handleViewAIDrafts:', error);
      await ctx.answerCbQuery('❌ Could not load drafts', true);
    }
  }

  /**
   * Show selected previous AI draft
   */
  async handlePickAIDraft(ctx) {
    try {
      const userId = ctx.from.id;
      const suggestionId = Number(ctx.match[1]);

      if (!Number.isInteger(suggestionId)) {
        await ctx.answerCbQuery('❌ Invalid draft', true);
        return;
      }

      const session = await this.db.getIntroSession(userId);
      if (!session || session.current_step === 0 || session.completed) {
        await ctx.answerCbQuery('❌ No active intro session', true);
        return;
      }

      const draft = await this.db.getAISuggestionById(userId, suggestionId);
      if (!draft) {
        await ctx.answerCbQuery('❌ Draft not found in this session', true);
        return;
      }

      // Get all drafts to determine which number this is
      const allDrafts = await this.db.getRecentAISuggestions(userId, 100);
      const draftIndex = allDrafts.findIndex(d => d.id === suggestionId);
      const draftNumber = draftIndex >= 0 ? draftIndex + 1 : '?';
      const totalDrafts = allDrafts.length;

      await ctx.answerCbQuery('✅ Loaded previous draft');

      // Remove buttons from the draft selection message
      try {
        await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
      } catch (e) {
        // ignore if message cannot be edited
      }

      // Store this as the currently selected draft
      await this.db.updateIntroSession(userId, 'selected_ai_draft', draft.suggestion_text);

      const replyText = `🗂️ *Draft ${draftNumber} of ${totalDrafts}*\n\n${draft.suggestion_text}\n\nUse this as your final intro. Click Restart to redo your answers, or Regenerate for another version.`;

      await ctx.reply(replyText, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('✅ Confirm', 'confirm_intro'),
            Markup.button.callback('🔄 Restart', 'edit_intro')
          ],
          [Markup.button.callback('🔁 Regenerate', 'regenerate_intro')],
          [Markup.button.callback('📚 Previous Drafts', 'view_ai_drafts')]
        ])
      });
    } catch (error) {
      console.error('Error in handlePickAIDraft:', error);
      await ctx.answerCbQuery('❌ Could not load draft', true);
    }
  }

  /**
   * Handle /confirm command to finalize intro
   */
  async handleConfirm(ctx) {
    try {
      const userId = ctx.from.id;
      const session = await this.db.getIntroSession(userId);

      if (!session || session.completed || session.current_step === 0) {
        await ctx.reply('❌ No pending introduction to confirm. Use /start to begin.');
        return;
      }

      // Get welcome message ID and delete it from the group
      try {
        const welcomeMessageId = await this.db.getWelcomeMessageId(userId);
        if (welcomeMessageId) {
          try {
            await this.bot.telegram.deleteMessage(this.mainGroupId, welcomeMessageId);
            console.log(`✅ Deleted welcome message (${welcomeMessageId}) for user ${userId}`);
            await this.db.clearWelcomeMessageId(userId);
          } catch (deleteErr) {
            console.log(`⚠️ Could not delete welcome message: ${deleteErr.message}`);
          }
        }
      } catch (error) {
        console.log(`⚠️ Error retrieving welcome message ID: ${error.message}`);
      }

      // Get user data
      const user = await this.db.getUser(userId);

      // Use AI draft if available, otherwise use manual intro_statement
      const finalIntro = session.selected_ai_draft || session.intro_statement;

      // Create formatted intro message for main group
      const introPost = INTRO_POSTED_TO_GROUP(
        session.name,
        session.occupation,
        session.location,
        session.fun_fact,
        session.intro_statement,
        finalIntro,
        userId,
        ctx.from.username
      );

      // Post to main group
      try {
        const sent = await this.bot.telegram.sendMessage(
          this.mainGroupId,
          introPost,
          { parse_mode: 'HTML' }
        );
        console.log(`✅ Posted introduction for user ${userId} to main group`);

        // Pin the introduction message so it's visible at top of the group
        try {
          await this.bot.telegram.pinChatMessage(this.mainGroupId, sent.message_id);
          // Store the pinned message ID for later unpinning
          await this.db.storePinnedIntroMessage(userId, sent.message_id);
          console.log(`✅ Pinned introduction message (${sent.message_id}) for user ${userId}`);
          // Schedule unpin after 1 day
          this.scheduleUnpinMessage(userId, sent.message_id);
        } catch (pinErr) {
          console.error('Error pinning intro message:', pinErr);
        }
      } catch (error) {
        console.error('Failed to post to main group:', error);
      }

      // Mark user as introduced
      await this.db.markUserAsIntroduced(userId, 0);
      await this.db.completeIntroSession(userId);

      // Unrestrict user permissions in main group
      try {
        await this.bot.telegram.restrictChatMember(
          this.mainGroupId,
          userId,
          {
            can_send_messages: true,
            can_send_media_messages: true,
            can_send_polls: true,
            can_send_other_messages: true,
            can_add_web_page_previews: true,
            can_change_info: false,
            can_invite_users: false,
            can_pin_messages: false
          }
        );
        console.log(`✅ Unrestricted user ${userId} permissions in main group`);
      } catch (error) {
        console.log('Could not update permissions:', error.message);
      }

      // Send confirmation DM
      await ctx.reply(INTRO_POSTED_MESSAGE(session.name), { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in /confirm:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Handle /edit command to restart intro
   */
  async handleEdit(ctx) {
    try {
      const userId = ctx.from.id;
      const session = await this.db.getIntroSession(userId);

      if (!session) {
        await ctx.reply('❌ No pending introduction to edit. Use /start to begin.');
        return;
      }

      // Reset the session
      await this.db.resetIntroSession(userId);

      await ctx.reply('🔄 Restarting your introduction. Let\'s go!', { parse_mode: 'HTML' });
      await this.db.updateIntroStep(userId, 1);
      await ctx.reply(INTRO_STEP_1_PROMPT, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in /edit:', error);
      await ctx.reply('❌ An error occurred. Please try again.');
    }
  }

  /**
   * Handle Confirm button click
   */
  async handleConfirmIntroButton(ctx) {
    try {
      const userId = ctx.from.id;
      const session = await this.db.getIntroSession(userId);

      if (!session || session.completed || session.current_step === 0) {
        await ctx.answerCbQuery('❌ No pending introduction to confirm', true);
        return;
      }

      // Remove buttons from the previous message so old buttons can't be used
      try {
        await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
      } catch (e) {
        // ignore if message cannot be edited
      }

      // Get welcome message ID and delete it from the group
      try {
        const welcomeMessageId = await this.db.getWelcomeMessageId(userId);
        if (welcomeMessageId) {
          try {
            await this.bot.telegram.deleteMessage(this.mainGroupId, welcomeMessageId);
            console.log(`✅ Deleted welcome message (${welcomeMessageId}) for user ${userId}`);
            await this.db.clearWelcomeMessageId(userId);
          } catch (deleteErr) {
            console.log(`⚠️ Could not delete welcome message: ${deleteErr.message}`);
          }
        }
      } catch (error) {
        console.log(`⚠️ Error retrieving welcome message ID: ${error.message}`);
      }

      // Use AI draft if available, otherwise use manual intro_statement
      const finalIntro = session.selected_ai_draft || session.intro_statement;

      // Create formatted intro message for main group
      const introPost = INTRO_POSTED_TO_GROUP(
        session.name,
        session.occupation,
        session.location,
        session.fun_fact,
        session.intro_statement,
        finalIntro,
        userId,
        ctx.from.username
      );

      // Post to main group
      try {
        const sent = await this.bot.telegram.sendMessage(
          this.mainGroupId,
          introPost,
          { parse_mode: 'HTML' }
        );
        console.log(`✅ Posted introduction for user ${userId} to main group`);

        // Pin the introduction message so it's visible at top of the group
        try {
          await this.bot.telegram.pinChatMessage(this.mainGroupId, sent.message_id);
          // Store the pinned message ID for later unpinning
          await this.db.storePinnedIntroMessage(userId, sent.message_id);
          console.log(`✅ Pinned introduction message (${sent.message_id}) for user ${userId}`);
          // Schedule unpin after 1 day
          this.scheduleUnpinMessage(userId, sent.message_id);
        } catch (pinErr) {
          console.error('Error pinning intro message:', pinErr);
        }
      } catch (error) {
        console.error('Failed to post to main group:', error);
      }

      // Mark user as introduced
      await this.db.markUserAsIntroduced(userId, 0);
      await this.db.completeIntroSession(userId);

      // Unrestrict user permissions in main group
      try {
        await this.bot.telegram.restrictChatMember(
          this.mainGroupId,
          userId,
          {
            can_send_messages: true,
            can_send_media_messages: true,
            can_send_polls: true,
            can_send_other_messages: true,
            can_add_web_page_previews: true,
            can_change_info: false,
            can_invite_users: false,
            can_pin_messages: false
          }
        );
        console.log(`✅ Unrestricted user ${userId} permissions in main group`);
      } catch (error) {
        console.log('Could not update permissions:', error.message);
      }

      await ctx.answerCbQuery('✅ Introduction confirmed!');
      await ctx.reply(INTRO_POSTED_MESSAGE(session.name), { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in handleConfirmIntroButton:', error);
      await ctx.answerCbQuery('❌ An error occurred', true);
    }
  }

  /**
   * Handle Edit button click
   */
  async handleEditIntroButton(ctx) {
    try {
      const userId = ctx.from.id;
      const session = await this.db.getIntroSession(userId);

      if (!session) {
        await ctx.answerCbQuery('❌ No pending introduction to edit', true);
        return;
      }

      // Reset the session
      await this.db.resetIntroSession(userId);

      await ctx.answerCbQuery('✏️ Let\'s edit your introduction');
      // remove buttons from the previous message so confirm/regenerate can't be used
      try {
        await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
      } catch (e) {
        // ignore if message cannot be edited
      }

      await ctx.reply('🔄 Restarting your introduction. Let\'s go!', { parse_mode: 'HTML' });
      await this.db.updateIntroStep(userId, 1);
      await ctx.reply(INTRO_STEP_1_PROMPT, { parse_mode: 'HTML' });
    } catch (error) {
      console.error('Error in handleEditIntroButton:', error);
      await ctx.answerCbQuery('❌ An error occurred', true);
    }
  }

  /**
   * Start the bot
   */
  async start() {
    try {
      console.log('🚀 Starting bot...');
      await this.init();

      console.log('📡 Connecting to Telegram using polling...');

      // Simple polling setup
      this.bot.launch();

      console.log('✅ Bot is running!');
      console.log('📨 Waiting for messages...');
      console.log('📝 Press Ctrl+C to stop\n');

      // Enable graceful stop - use on() not once() so it listens every time
      process.on('SIGINT', async () => {
        await this.stop();
      });
      process.on('SIGTERM', async () => {
        await this.stop();
      });
    } catch (error) {
      console.error('❌ Failed to start bot:', error.message);
      console.error('\n⚠️ Possible causes:');
      console.error('• BOT_TOKEN is invalid or revoked');
      console.error('• Internet connection issue');
      console.error('• Telegram API temporary issue');
      process.exit(1);
    }
  }

  /**
   * Stop the bot gracefully
   */
  async stop() {
    try {
      console.log('\n\n🛑 Stopping bot...');
      try {
        await this.bot.stop();
      } catch (e) {
        console.log('Bot stop error (continuing):', e.message);
      }

      try {
        await this.db.close();
      } catch (e) {
        console.log('DB close error (continuing):', e.message);
      }

      console.log('✅ Bot stopped successfully');
      process.exit(0);
    } catch (error) {
      console.error('Error stopping bot:', error);
      process.exit(1);
    }
  }
}

module.exports = OnboardingBot;
