import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from 'discord.js';
import { ORCHESTRATOR_URL } from '@minion/shared';

export const logsCommandDef = new SlashCommandBuilder()
  .setName('minion-logs')
  .setDescription('View logs for a specific run')
  .addStringOption((opt) =>
    opt
      .setName('run_id')
      .setDescription('The run ID to fetch logs for')
      .setRequired(true),
  );

const STATUS_COLORS: Record<string, number> = {
  initializing: 0x3b82f6,
  context_gathering: 0x3b82f6,
  coding: 0x3b82f6,
  linting: 0x3b82f6,
  testing: 0x3b82f6,
  pr_creation: 0x3b82f6,
  success: 0x22c55e,
  failure: 0xef4444,
  cancelled: 0x6b7280,
};

export async function handleLogs(interaction: ChatInputCommandInteraction): Promise<void> {
  const runId = interaction.options.getString('run_id', true);

  await interaction.deferReply();

  try {
    const [runRes, logsRes] = await Promise.all([
      fetch(`${ORCHESTRATOR_URL}/runs/${runId}`),
      fetch(`${ORCHESTRATOR_URL}/runs/${runId}/logs`),
    ]);

    if (!runRes.ok) {
      if (runRes.status === 404) {
        await interaction.editReply(`Run \`${runId}\` not found.`);
        return;
      }
      throw new Error(`Failed to fetch run: ${runRes.statusText}`);
    }

    if (!logsRes.ok) {
      throw new Error(`Failed to fetch logs: ${logsRes.statusText}`);
    }

    const run = (await runRes.json()) as {
      id: string;
      taskId: string;
      status: string;
      phase: string | null;
      branchName: string | null;
      errorMessage: string | null;
    };

    const logs = (await logsRes.json()) as Array<{
      timestamp: string;
      level: string;
      phase: string | null;
      message: string;
    }>;

    const color = STATUS_COLORS[run.status] ?? 0x3b82f6;

    const embed = new EmbedBuilder()
      .setTitle(`Run ${run.id}`)
      .setColor(color)
      .addFields(
        { name: 'Status', value: run.status, inline: true },
        { name: 'Phase', value: run.phase ?? 'N/A', inline: true },
        { name: 'Task ID', value: `\`${run.taskId}\``, inline: true },
      )
      .setTimestamp();

    if (run.branchName) {
      embed.addFields({ name: 'Branch', value: `\`${run.branchName}\``, inline: true });
    }

    if (run.errorMessage) {
      embed.addFields({
        name: 'Error',
        value: run.errorMessage.slice(0, 1024),
      });
    }

    // Format log entries as a code block
    const recentLogs = logs.slice(-20); // Show last 20 log entries
    if (recentLogs.length > 0) {
      const logLines = recentLogs.map((log) => {
        const ts = new Date(log.timestamp).toLocaleTimeString();
        const level = log.level.toUpperCase().padEnd(5);
        const phase = log.phase ? `[${log.phase}] ` : '';
        return `${ts} ${level} ${phase}${log.message}`;
      });

      // Discord embed field value max is 1024 chars; use a code block
      const logText = logLines.join('\n');
      const truncated = logText.length > 950
        ? logText.slice(0, 950) + '\n... (truncated)'
        : logText;

      embed.addFields({
        name: `Logs (${logs.length} entries, showing last ${recentLogs.length})`,
        value: `\`\`\`\n${truncated}\n\`\`\``,
      });
    } else {
      embed.addFields({
        name: 'Logs',
        value: 'No log entries yet.',
      });
    }

    await interaction.editReply({ embeds: [embed] });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await interaction.editReply(`Failed to fetch logs: ${message}`);
  }
}
