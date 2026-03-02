import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  type ChatInputCommandInteraction,
} from 'discord.js';
import { runCommandDef, handleRun } from './commands/run.js';
import { statusCommandDef, handleStatus } from './commands/status.js';
import { logsCommandDef, handleLogs } from './commands/logs.js';

const commands = [
  runCommandDef.toJSON(),
  statusCommandDef.toJSON(),
  logsCommandDef.toJSON(),
];

const commandHandlers: Record<
  string,
  (interaction: ChatInputCommandInteraction) => Promise<void>
> = {
  'minion-run': handleRun,
  'minion-status': handleStatus,
  'minion-logs': handleLogs,
};

export function createBot(token: string): Client {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  client.once('ready', async () => {
    if (!client.user) {
      console.error('[minion-discord] Client user not available after ready.');
      return;
    }

    console.log(`[minion-discord] Logged in as ${client.user.tag}`);
    console.log(`[minion-discord] Registering ${commands.length} slash commands...`);

    try {
      const rest = new REST().setToken(token);
      await rest.put(Routes.applicationCommands(client.user.id), {
        body: commands,
      });
      console.log('[minion-discord] Slash commands registered successfully.');
    } catch (err) {
      console.error('[minion-discord] Failed to register slash commands:', err);
    }
  });

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const handler = commandHandlers[interaction.commandName];
    if (!handler) {
      console.warn(`[minion-discord] Unknown command: ${interaction.commandName}`);
      return;
    }

    try {
      await handler(interaction);
    } catch (err) {
      console.error(`[minion-discord] Error handling /${interaction.commandName}:`, err);

      const message = 'An unexpected error occurred. Please try again.';
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(message).catch(() => {});
      } else {
        await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
      }
    }
  });

  return client;
}

export async function startBot(token: string): Promise<Client> {
  const client = createBot(token);
  await client.login(token);
  return client;
}
