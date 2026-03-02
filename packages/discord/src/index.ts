import { startBot } from './bot.js';

const token = process.env.DISCORD_TOKEN;

if (!token) {
  console.error('[minion-discord] DISCORD_TOKEN environment variable is required.');
  console.error('[minion-discord] Set it before starting the bot:');
  console.error('  export DISCORD_TOKEN=your-bot-token-here');
  process.exit(1);
}

console.log('[minion-discord] Starting Minion Discord bot...');

startBot(token).catch((err) => {
  console.error('[minion-discord] Fatal error:', err);
  process.exit(1);
});
