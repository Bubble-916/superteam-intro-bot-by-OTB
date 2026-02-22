/**
 * Database module for managing user introduction status
 * Uses SQLite for persistent storage
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class Database {
  constructor(dbPath = './data/bot.db') {
    this.dbPath = dbPath;
    this.db = null;
    this.initialized = false;
  }

  /**
   * Initialize database connection and create tables
   */
  async init() {
    return new Promise((resolve, reject) => {
      // Ensure data directory exists
      const dataDir = path.dirname(this.dbPath);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          reject(new Error(`Database connection failed: ${err.message}`));
          return;
        }

        this.createTables()
          .then(() => {
            this.initialized = true;
            console.log('✅ Database initialized successfully');
            resolve();
          })
          .catch(reject);
      });
    });
  }

  /**
   * Create necessary tables
   */
  async createTables() {
    return new Promise((resolve, reject) => {
      const tableQueries = [
        `CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY,
          user_id INTEGER UNIQUE NOT NULL,
          username TEXT,
          first_name TEXT,
          last_name TEXT,
          is_introduced INTEGER DEFAULT 0,
          intro_message_id INTEGER,
          intro_channel_message_id INTEGER,
          welcome_message_id INTEGER,
          intro_pinned_message_id INTEGER,
          intro_pinned_at DATETIME,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          introduced_at DATETIME,
          last_checked DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS intro_sessions (
          id INTEGER PRIMARY KEY,
          user_id INTEGER UNIQUE NOT NULL,
          current_step INTEGER DEFAULT 0,
          name TEXT,
          occupation TEXT,
          location TEXT,
          fun_fact TEXT,
          intro_statement TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          completed INTEGER DEFAULT 0,
          FOREIGN KEY(user_id) REFERENCES users(user_id)
        )`,
        // track each time a user requests an AI suggestion (Gemini)
        `CREATE TABLE IF NOT EXISTS gemini_requests (
          id INTEGER PRIMARY KEY,
          user_id INTEGER NOT NULL,
          requested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(user_id)
        )`,
        // store AI-generated intro drafts for the user's current intro session
        `CREATE TABLE IF NOT EXISTS ai_suggestions (
          id INTEGER PRIMARY KEY,
          user_id INTEGER NOT NULL,
          suggestion_text TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(user_id) REFERENCES users(user_id)
        )`
      ];

      const indexQueries = [
        `CREATE INDEX IF NOT EXISTS idx_users_user_id ON users(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_users_is_introduced ON users(is_introduced)`,
        `CREATE INDEX IF NOT EXISTS idx_intro_sessions_user_id ON intro_sessions(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_gemini_requests_user_id ON gemini_requests(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_ai_suggestions_user_id ON ai_suggestions(user_id)`
      ];

      let completed = 0;
      const errors = [];

      // First create all tables
      tableQueries.forEach((query) => {
        this.db.run(query, (err) => {
          if (err) {
            errors.push(err);
          }
          completed++;

          // Once tables are done, create indexes
          if (completed === tableQueries.length) {
            if (errors.length > 0) {
              reject(errors[0]);
              return;
            }

            // Now create indexes
            let indexCompleted = 0;
            indexQueries.forEach((indexQuery) => {
              this.db.run(indexQuery, (err) => {
                if (err) {
                  errors.push(err);
                }
                indexCompleted++;

                if (indexCompleted === indexQueries.length) {
                  if (errors.length > 0) {
                    reject(errors[0]);
                  } else {
                    // Run migrations
                    this.runMigrations()
                      .then(resolve)
                      .catch(reject);
                  }
                }
              });
            });
          }
        });
      });
    });
  }

  /**
   * Run database migrations
   */
  async runMigrations() {
    return new Promise((resolve, reject) => {
      const migrations = [
        // Add welcome_message_id column if it doesn't exist
        {
          name: 'add_welcome_message_id',
          query: `ALTER TABLE users ADD COLUMN welcome_message_id INTEGER`,
          ignoreError: true // Ignore "duplicate column" errors
        },
        // Add intro_pinned_message_id column if it doesn't exist
        {
          name: 'add_intro_pinned_message_id',
          query: `ALTER TABLE users ADD COLUMN intro_pinned_message_id INTEGER`,
          ignoreError: true
        },
        // Add intro_pinned_at column if it doesn't exist
        {
          name: 'add_intro_pinned_at',
          query: `ALTER TABLE users ADD COLUMN intro_pinned_at DATETIME`,
          ignoreError: true
        },
        // Add selected_ai_draft column to track which AI draft user is viewing
        {
          name: 'add_selected_ai_draft',
          query: `ALTER TABLE intro_sessions ADD COLUMN selected_ai_draft TEXT`,
          ignoreError: true
        }
      ];

      let migrationIndex = 0;
      const runNextMigration = () => {
        if (migrationIndex >= migrations.length) {
          resolve();
          return;
        }

        const migration = migrations[migrationIndex];
        this.db.run(migration.query, (err) => {
          if (err) {
            if (migration.ignoreError && err.message.includes('duplicate column')) {
              // Column already exists, continue
              console.log(`✅ Migration '${migration.name}' - column already exists`);
            } else if (migration.ignoreError) {
              console.log(`⚠️ Migration '${migration.name}' error (ignored): ${err.message}`);
            } else {
              reject(err);
              return;
            }
          } else {
            console.log(`✅ Migration '${migration.name}' completed`);
          }
          migrationIndex++;
          runNextMigration();
        });
      };

      runNextMigration();
    });
  }

  /**
   * Add a new user to the database
   */
  async addUser(userId, userData) {
    return new Promise((resolve, reject) => {
      const { username, first_name, last_name } = userData;
      this.db.run(
        `INSERT INTO users (user_id, username, first_name, last_name)
         VALUES (?, ?, ?, ?)`,
        [userId, username, first_name, last_name],
        function (err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  /**
   * Get user information
   */
  async getUser(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM users WHERE user_id = ?',
        [userId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  /**
   * Get user information by username
   */
  async getUserByUsername(username) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM users WHERE username = ?',
        [username],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  /**
   * Check if user has been introduced
   */
  async isUserIntroduced(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT is_introduced FROM users WHERE user_id = ?',
        [userId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row ? row.is_introduced === 1 : false);
        }
      );
    });
  }

  /**
   * Mark user as introduced
   */
  async markUserAsIntroduced(userId, messageId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE users 
         SET is_introduced = 1, intro_channel_message_id = ?, introduced_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [messageId, userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Mark user as not introduced (admin override)
   */
  async markUserAsNotIntroduced(userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE users 
         SET is_introduced = 0, introduced_at = NULL
         WHERE user_id = ?`,
        [userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Record that a user requested an AI/Gemini suggestion.
   * Used for rate limiting and daily quotas.
   */
  async recordGeminiRequest(userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO gemini_requests (user_id) VALUES (?)`,
        [userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Count how many Gemini requests the user has made today (local date).
   */
  async getGeminiRequestsCountToday(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT COUNT(*) as cnt FROM gemini_requests
         WHERE user_id = ?
           AND date(requested_at,'localtime') = date('now','localtime')`,
        [userId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row ? row.cnt : 0);
        }
      );
    });
  }

  /**
   * Store an AI-generated suggestion for the user's current session.
   */
  async storeAISuggestion(userId, suggestionText) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO ai_suggestions (user_id, suggestion_text) VALUES (?, ?)`,
        [userId, suggestionText],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Get recent AI suggestions for the user's current session.
   */
  async getRecentAISuggestions(userId, limit = 5) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT id, suggestion_text, created_at
         FROM ai_suggestions
         WHERE user_id = ?
         ORDER BY id ASC
         LIMIT ?`,
        [userId, limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });
  }

  /**
   * Get one AI suggestion by id for a specific user.
   */
  async getAISuggestionById(userId, suggestionId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT id, suggestion_text, created_at
         FROM ai_suggestions
         WHERE user_id = ? AND id = ?
         LIMIT 1`,
        [userId, suggestionId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row || null);
        }
      );
    });
  }

  /**
   * Clear AI suggestion history for the user.
   * Used to keep suggestions scoped to a single intro session.
   */
  async clearAISuggestions(userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `DELETE FROM ai_suggestions WHERE user_id = ?`,
        [userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Get all non-introduced users
   */
  async getNonIntroducedUsers() {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM users WHERE is_introduced = 0 ORDER BY created_at',
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });
  }

  /**
   * Get statistics
   */
  async getStats() {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT 
          COUNT(*) as total_users,
          SUM(CASE WHEN is_introduced = 1 THEN 1 ELSE 0 END) as introduced_users,
          SUM(CASE WHEN is_introduced = 0 THEN 1 ELSE 0 END) as pending_users
         FROM users`,
        (err, row) => {
          if (err) reject(err);
          else resolve(row || { total_users: 0, introduced_users: 0, pending_users: 0 });
        }
      );
    });
  }

  /**
   * Get or create an intro session for a user
   */
  async getOrCreateIntroSession(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM intro_sessions WHERE user_id = ?',
        [userId],
        async (err, row) => {
          if (err) {
            reject(err);
            return;
          }
          
          if (row) {
            resolve(row);
          } else {
            // Create new session
            this.db.run(
              `INSERT INTO intro_sessions (user_id, current_step) VALUES (?, 0)`,
              [userId],
              function (err) {
                if (err) {
                  reject(err);
                } else {
                  const newSession = {
                    user_id: userId,
                    current_step: 0,
                    name: null,
                    occupation: null,
                    location: null,
                    fun_fact: null,
                    intro_statement: null,
                    completed: 0
                  };
                  resolve(newSession);
                }
              }
            );
          }
        }
      );
    });
  }

  /**
   * Update intro session with field response
   */
  async updateIntroSession(userId, fieldName, fieldValue) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE intro_sessions 
         SET ${fieldName} = ?, updated_at = CURRENT_TIMESTAMP 
         WHERE user_id = ?`,
        [fieldValue, userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Update intro session step
   */
  async updateIntroStep(userId, step) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE intro_sessions 
         SET current_step = ?, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [step, userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Mark intro session as completed
   */
  async completeIntroSession(userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE intro_sessions 
         SET completed = 1, selected_ai_draft = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [userId],
        async (err) => {
          if (err) {
            reject(err);
            return;
          }
          try {
            await this.clearAISuggestions(userId);
            resolve();
          } catch (clearErr) {
            reject(clearErr);
          }
        }
      );
    });
  }

  /**
   * Get intro session data
   */
  async getIntroSession(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM intro_sessions WHERE user_id = ?',
        [userId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  /**
   * Reset intro session for a user (allows redo)
   */
  async resetIntroSession(userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE intro_sessions 
         SET current_step = 0, name = NULL, occupation = NULL, location = NULL, 
             fun_fact = NULL, intro_statement = NULL, selected_ai_draft = NULL, completed = 0,
             updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [userId],
        async (err) => {
          if (err) {
            reject(err);
            return;
          }
          try {
            await this.clearAISuggestions(userId);
            resolve();
          } catch (clearErr) {
            reject(clearErr);
          }
        }
      );
    });
  }

  /**
   * Store welcome message ID for a user
   */
  async storeWelcomeMessageId(userId, messageId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE users 
         SET welcome_message_id = ?
         WHERE user_id = ?`,
        [messageId, userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Get welcome message ID for a user
   */
  async getWelcomeMessageId(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT welcome_message_id FROM users WHERE user_id = ?`,
        [userId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row ? row.welcome_message_id : null);
        }
      );
    });
  }

  /**
   * Clear welcome message ID for a user
   */
  async clearWelcomeMessageId(userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE users 
         SET welcome_message_id = NULL
         WHERE user_id = ?`,
        [userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Store pinned intro message info for a user
   */
  async storePinnedIntroMessage(userId, messageId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE users 
         SET intro_pinned_message_id = ?, intro_pinned_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [messageId, userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Get pinned intro message info for a user
   */
  async getPinnedIntroMessage(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT intro_pinned_message_id, intro_pinned_at FROM users WHERE user_id = ?`,
        [userId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row ? { messageId: row.intro_pinned_message_id, pinnedAt: row.intro_pinned_at } : { messageId: null, pinnedAt: null });
        }
      );
    });
  }

  /**
   * Clear pinned intro message info for a user
   */
  async clearPinnedIntroMessage(userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE users 
         SET intro_pinned_message_id = NULL, intro_pinned_at = NULL
         WHERE user_id = ?`,
        [userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Close database connection
   */
  close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

module.exports = Database;
