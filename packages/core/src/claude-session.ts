import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'eventemitter3';
import type { RunPhase } from '@minion/shared';
import { CLAUDE_SESSION_TIMEOUT_MS } from '@minion/shared';

export interface ClaudeSessionEvents {
  message: (data: ClaudeStreamMessage) => void;
  tool_use: (data: { tool: string; input: Record<string, unknown> }) => void;
  result: (data: { text: string; costUsd: number }) => void;
  error: (error: Error) => void;
  exit: (code: number | null) => void;
}

export interface ClaudeStreamMessage {
  type: string;
  subtype?: string;
  message?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  result?: string;
  cost_usd?: number;
  duration_ms?: number;
  session_id?: string;
}

export interface ClaudeSessionOptions {
  prompt: string;
  cwd: string;
  systemPrompt?: string;
  mcpConfigPath?: string;
  timeoutMs?: number;
  allowedTools?: string[];
}

export class ClaudeSession extends EventEmitter<ClaudeSessionEvents> {
  private process: ChildProcess | null = null;
  private timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  private buffer = '';

  async run(options: ClaudeSessionOptions): Promise<{ text: string; costUsd: number }> {
    return new Promise((resolve, reject) => {
      const args = [
        '--print',
        '--output-format', 'stream-json',
        '--dangerously-skip-permissions',
        '--verbose',
      ];

      if (options.systemPrompt) {
        args.push('--system-prompt', options.systemPrompt);
      }

      if (options.mcpConfigPath) {
        args.push('--mcp-config', options.mcpConfigPath);
      }

      if (options.allowedTools) {
        for (const tool of options.allowedTools) {
          args.push('--allowedTools', tool);
        }
      }

      args.push(options.prompt);

      // Critical: remove CLAUDECODE env var to allow nested sessions
      const env = { ...process.env };
      delete env.CLAUDECODE;

      this.process = spawn('claude', args, {
        cwd: options.cwd,
        env,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let resultText = '';
      let costUsd = 0;

      const timeoutMs = options.timeoutMs ?? CLAUDE_SESSION_TIMEOUT_MS;
      this.timeoutHandle = setTimeout(() => {
        this.cancel();
        reject(new Error(`Claude session timed out after ${timeoutMs / 1000}s`));
      }, timeoutMs);

      this.process.stdout?.on('data', (chunk: Buffer) => {
        this.buffer += chunk.toString();
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const msg: ClaudeStreamMessage = JSON.parse(line);
            this.emit('message', msg);

            if (msg.type === 'assistant' && msg.subtype === 'tool_use' && msg.tool_name) {
              this.emit('tool_use', {
                tool: msg.tool_name,
                input: msg.tool_input ?? {},
              });
            }

            if (msg.type === 'result') {
              resultText = msg.result ?? '';
              costUsd = msg.cost_usd ?? 0;
              this.emit('result', { text: resultText, costUsd });
            }
          } catch {
            // Non-JSON line, ignore
          }
        }
      });

      this.process.stderr?.on('data', (chunk: Buffer) => {
        const text = chunk.toString().trim();
        if (text) {
          this.emit('error', new Error(text));
        }
      });

      this.process.on('exit', (code) => {
        this.cleanup();
        this.emit('exit', code);
        if (code === 0) {
          resolve({ text: resultText, costUsd });
        } else {
          reject(new Error(`Claude process exited with code ${code}`));
        }
      });

      this.process.on('error', (err) => {
        this.cleanup();
        reject(err);
      });
    });
  }

  cancel(): void {
    if (this.process && !this.process.killed) {
      this.process.kill('SIGTERM');
      setTimeout(() => {
        if (this.process && !this.process.killed) {
          this.process.kill('SIGKILL');
        }
      }, 5000);
    }
    this.cleanup();
  }

  private cleanup(): void {
    if (this.timeoutHandle) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
  }
}
