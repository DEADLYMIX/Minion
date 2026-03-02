import type { MinionEvent } from '@minion/shared';

export interface WebhookRelayOptions {
  /** URL of the Cloudflare Worker webhook endpoint */
  workerUrl: string;
  /** Maximum number of retries for failed requests */
  maxRetries?: number;
  /** Base delay in ms between retries (exponential backoff) */
  retryDelayMs?: number;
}

/**
 * Relays events from the local orchestrator to a remote Cloudflare Worker
 * endpoint via HTTP POST. This enables the cloud dashboard to receive
 * real-time updates even when running on Cloudflare Pages/Workers.
 */
export class WebhookRelay {
  private workerUrl: string;
  private maxRetries: number;
  private retryDelayMs: number;
  private queue: MinionEvent[] = [];
  private flushing = false;
  private enabled = true;

  constructor(options: WebhookRelayOptions) {
    this.workerUrl = options.workerUrl.replace(/\/$/, '');
    this.maxRetries = options.maxRetries ?? 3;
    this.retryDelayMs = options.retryDelayMs ?? 1000;
  }

  /**
   * Push an event to be relayed to the remote worker.
   * Events are sent immediately; if the send fails, retries are attempted.
   */
  async push(event: MinionEvent): Promise<void> {
    if (!this.enabled) return;

    this.queue.push(event);
    if (!this.flushing) {
      await this.flush();
    }
  }

  /**
   * Process all queued events sequentially.
   */
  private async flush(): Promise<void> {
    this.flushing = true;

    while (this.queue.length > 0) {
      const event = this.queue.shift()!;
      await this.sendWithRetry(event);
    }

    this.flushing = false;
  }

  /**
   * Send a single event with exponential backoff retries.
   */
  private async sendWithRetry(event: MinionEvent): Promise<void> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const res = await fetch(`${this.workerUrl}/api/webhooks/event`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(event),
        });

        if (res.ok) return;

        lastError = new Error(
          `Webhook relay failed with status ${res.status}`,
        );
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }

      // Exponential backoff before next retry
      if (attempt < this.maxRetries) {
        const delay = this.retryDelayMs * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    // Log but don't throw -- relay failures shouldn't break the orchestrator
    console.warn(
      `[WebhookRelay] Failed to relay event after ${this.maxRetries + 1} attempts:`,
      lastError?.message,
    );
  }

  /**
   * Stop relaying events. Pending events in the queue will be discarded.
   */
  disable(): void {
    this.enabled = false;
    this.queue = [];
  }

  /**
   * Re-enable relaying events.
   */
  enable(): void {
    this.enabled = true;
  }
}
