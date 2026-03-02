import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from 'discord.js';
import { ORCHESTRATOR_URL } from '@minion/shared';

export const runCommandDef = new SlashCommandBuilder()
  .setName('minion-run')
  .setDescription('Dispatch a task to a minion worker')
  .addStringOption((opt) =>
    opt
      .setName('task')
      .setDescription('Task description (what the minion should do)')
      .setRequired(true),
  )
  .addStringOption((opt) =>
    opt
      .setName('project')
      .setDescription('Project ID to run against')
      .setRequired(false),
  )
  .addStringOption((opt) =>
    opt
      .setName('priority')
      .setDescription('Task priority level')
      .setRequired(false)
      .addChoices(
        { name: 'Low', value: 'low' },
        { name: 'Normal', value: 'normal' },
        { name: 'High', value: 'high' },
        { name: 'Urgent', value: 'urgent' },
      ),
  );

export async function handleRun(interaction: ChatInputCommandInteraction): Promise<void> {
  const taskDescription = interaction.options.getString('task', true);
  const projectId = interaction.options.getString('project');
  const priority = interaction.options.getString('priority') ?? 'normal';

  await interaction.deferReply();

  try {
    // If no project specified, try to find one
    let resolvedProjectId = projectId;
    if (!resolvedProjectId) {
      const projectsRes = await fetch(`${ORCHESTRATOR_URL}/projects`);
      if (!projectsRes.ok) {
        throw new Error(`Failed to list projects: ${projectsRes.statusText}`);
      }
      const projects = (await projectsRes.json()) as Array<{ id: string; name: string }>;

      if (projects.length === 0) {
        await interaction.editReply('No projects registered. Register a project first via the CLI.');
        return;
      }
      if (projects.length === 1) {
        resolvedProjectId = projects[0].id;
      } else {
        const names = projects.map((p) => `\`${p.id}\` - ${p.name}`).join('\n');
        await interaction.editReply(
          `Multiple projects found. Specify one with the \`project\` option:\n${names}`,
        );
        return;
      }
    }

    const res = await fetch(`${ORCHESTRATOR_URL}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: resolvedProjectId,
        title: taskDescription,
        description: taskDescription,
        priority,
        source: 'discord',
      }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error((body as any).error ?? `HTTP ${res.status}`);
    }

    const { task, run } = (await res.json()) as {
      task: { id: string; title: string; status: string };
      run: { id: string; status: string };
    };

    const embed = new EmbedBuilder()
      .setTitle('Task Dispatched')
      .setColor(0x3b82f6)
      .addFields(
        { name: 'Task ID', value: `\`${task.id}\``, inline: true },
        { name: 'Run ID', value: `\`${run.id}\``, inline: true },
        { name: 'Priority', value: priority, inline: true },
        { name: 'Title', value: task.title },
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });

    // Follow up with status updates by polling
    pollRunStatus(interaction, run.id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await interaction.editReply(`Failed to dispatch task: ${message}`);
  }
}

async function pollRunStatus(
  interaction: ChatInputCommandInteraction,
  runId: string,
): Promise<void> {
  const terminalStatuses = new Set(['success', 'failure', 'cancelled']);
  const maxPolls = 90; // 15 minutes at 10-second intervals
  let polls = 0;

  const poll = async () => {
    while (polls < maxPolls) {
      await new Promise((r) => setTimeout(r, 10_000));
      polls++;

      try {
        const res = await fetch(`${ORCHESTRATOR_URL}/runs/${runId}`);
        if (!res.ok) break;

        const run = (await res.json()) as {
          id: string;
          status: string;
          phase: string | null;
          branchName: string | null;
          errorMessage: string | null;
          diffStats: { filesChanged: number; insertions: number; deletions: number } | null;
        };

        if (terminalStatuses.has(run.status)) {
          const isSuccess = run.status === 'success';
          const color = isSuccess ? 0x22c55e : 0xef4444;
          const title = isSuccess ? 'Task Completed' : 'Task Failed';

          const embed = new EmbedBuilder()
            .setTitle(title)
            .setColor(color)
            .addFields(
              { name: 'Run ID', value: `\`${run.id}\``, inline: true },
              { name: 'Status', value: run.status, inline: true },
            )
            .setTimestamp();

          if (run.branchName) {
            embed.addFields({ name: 'Branch', value: `\`${run.branchName}\``, inline: true });
          }

          if (run.diffStats) {
            embed.addFields({
              name: 'Changes',
              value: `${run.diffStats.filesChanged} files, +${run.diffStats.insertions} -${run.diffStats.deletions}`,
              inline: true,
            });
          }

          if (run.errorMessage) {
            embed.addFields({
              name: 'Error',
              value: run.errorMessage.slice(0, 1024),
            });
          }

          await interaction.followUp({ embeds: [embed] });
          return;
        }
      } catch {
        // Orchestrator might be temporarily unavailable; keep polling
      }
    }
  };

  // Fire-and-forget: poll in the background
  poll().catch(() => {});
}
