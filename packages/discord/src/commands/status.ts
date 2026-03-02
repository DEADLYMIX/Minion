import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from 'discord.js';
import { ORCHESTRATOR_URL } from '@minion/shared';

export const statusCommandDef = new SlashCommandBuilder()
  .setName('minion-status')
  .setDescription('Show minion pool status and recent tasks');

export async function handleStatus(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply();

  try {
    const [statusRes, tasksRes] = await Promise.all([
      fetch(`${ORCHESTRATOR_URL}/status`),
      fetch(`${ORCHESTRATOR_URL}/tasks`),
    ]);

    if (!statusRes.ok) {
      throw new Error(`Failed to fetch status: ${statusRes.statusText}`);
    }
    if (!tasksRes.ok) {
      throw new Error(`Failed to fetch tasks: ${tasksRes.statusText}`);
    }

    const status = (await statusRes.json()) as {
      pool: { active: number; queued: number; maxConcurrent: number };
      projects: number;
    };
    const tasks = (await tasksRes.json()) as Array<{
      id: string;
      title: string;
      status: string;
      priority: string;
      createdAt: string;
      prUrl: string | null;
    }>;

    const embed = new EmbedBuilder()
      .setTitle('Minion Status')
      .setColor(0x3b82f6)
      .addFields(
        {
          name: 'Workers',
          value: `${status.pool.active}/${status.pool.maxConcurrent} active`,
          inline: true,
        },
        {
          name: 'Queued',
          value: `${status.pool.queued}`,
          inline: true,
        },
        {
          name: 'Projects',
          value: `${status.projects}`,
          inline: true,
        },
      )
      .setTimestamp();

    // Show recent tasks (up to 10)
    const recentTasks = tasks.slice(0, 10);
    if (recentTasks.length > 0) {
      const statusEmoji: Record<string, string> = {
        pending: '\u23F3',
        queued: '\u{1F4CB}',
        running: '\u{1F504}',
        success: '\u2705',
        failure: '\u274C',
        cancelled: '\u23F9\uFE0F',
      };

      const taskLines = recentTasks.map((t) => {
        const emoji = statusEmoji[t.status] ?? '\u2753';
        const title = t.title.length > 40 ? t.title.slice(0, 37) + '...' : t.title;
        const pr = t.prUrl ? ` [PR](${t.prUrl})` : '';
        return `${emoji} \`${t.id}\` ${title}${pr}`;
      });

      embed.addFields({
        name: `Recent Tasks (${tasks.length} total)`,
        value: taskLines.join('\n') || 'No tasks.',
      });
    } else {
      embed.addFields({
        name: 'Tasks',
        value: 'No tasks found.',
      });
    }

    await interaction.editReply({ embeds: [embed] });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await interaction.editReply(`Failed to fetch status: ${message}`);
  }
}
