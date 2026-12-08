import type {
  RetryOptions,
  PublishOptions,
  SubscribeOptions,
  MessageMetadata,
} from "../../types.js";

export type { RetryOptions, PublishOptions, SubscribeOptions };

export type ResolvedRetryOptions = Required<RetryOptions>;

export const DEFAULT_RETRY_OPTIONS: ResolvedRetryOptions = {
  factor: 2,
  maxRetries: 3,
  maxDelayMs: 30_000,
  initialDelayMs: 1_000,
};

export type PublishErrorCode = "NO_SUBSCRIBERS" | "QUEUE_FULL";

export interface PublishQueueCapacity {
  queue: string;
  buffered: number;
  maxBuffered: number;
}

export class PublishError extends Error {
  constructor(
    public readonly code: PublishErrorCode,
    public readonly event: string,
    public readonly messageId: string,
    public readonly queues: readonly PublishQueueCapacity[] = [],
  ) {
    const queueSummary = queues
      .map(
        ({ queue, buffered, maxBuffered }) =>
          `${queue} (${buffered}/${maxBuffered})`,
      )
      .join(", ");

    const message =
      code === "NO_SUBSCRIBERS"
        ? `Cannot publish "${event}": no subscribers are registered.`
        : `Cannot publish "${event}": queue capacity is full (${queueSummary}).`;

    super(message);
    this.name = "PublishError";
  }
}

export interface DeadLetter {
  error: string;
  queue: string;
  event: string;
  payload: unknown;
  failedAt: number;
  messageId: string;
  retryCount: number;
  correlationId: string;
}

export interface QueueStats {
  active: number;
  isFull: boolean;
  retrying: number;
  buffered: number;
  maxBuffered: number;
  deadLettered: number;
}

export type MessageHandler<TPayload> = (
  payload: TPayload,
  metadata: MessageMetadata,
) => Promise<void> | void;
