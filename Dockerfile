FROM node:18-alpine

WORKDIR /app

# Copy package files only (not node_modules)
COPY package*.json ./

# Install dependencies fresh in container and rebuild native modules
RUN npm ci --only=production && npm rebuild

# Copy application code
COPY . .

# Create data directory for database
RUN mkdir -p /app/data

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "console.log('ok')" || exit 1

# Run bot
CMD ["node", "bot.js"]
