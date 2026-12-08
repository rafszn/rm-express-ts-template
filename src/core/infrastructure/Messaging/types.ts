import { QueueName } from "./contracts/queues.js";
import { EventMap, EventName } from "./contracts/event-map.js";

export interface PublishOptions {
  messageId?: string;
  persistent?: boolean;
  correlationId: string;
  headers?: Record<string, unknown>;
}

export interface RetryOptions {
  factor?: number;
  maxDelayMs?: number;
  maxRetries?: number;
  initialDelayMs?: number;
}

export interface SubscribeOptions {
  prefetch?: number;
  retry?: RetryOptions;
  concurrency?: number;
  maxQueueSize?: number;
  requeueOnError?: boolean;
  queueOptions?: Record<string, unknown>;
}

export type MessageMetadata =
  | {
      type: EventName;
      queue: QueueName;
      messageId: string;
      timestamp: number;
      retryCount?: number;
      redelivered: boolean;
      correlationId: string;
      headers?: Record<string, unknown>;
    }
  | {
      type?: string;
      exchange: string;
      timestamp: number;
      routingKey: string;
      messageId: string;
      deliveryTag: number;
      retryCount?: number;
      redelivered: boolean;
      correlationId: string;
      headers?: Record<string, unknown>;
    };

export type MessageHandler<K extends EventName> = (
  payload: EventMap[K],
  metadata: MessageMetadata,
) => Promise<void> | void;

export interface IPublisher {
  publish<K extends EventName>(
    event: K,
    payload: EventMap[K],
    options: PublishOptions,
  ): Promise<void>;
}

export interface IConsumer {
  subscribe<K extends EventName>(
    queue: QueueName,
    event: K,
    handler: MessageHandler<K>,
    options?: SubscribeOptions,
  ): Promise<void>;

  requeueDlqMessages(
    queue: QueueName,
    options?: { limit?: number; resetRetryCount?: boolean },
  ): Promise<{ requeued: number; failed: number }>;

  close(): Promise<void>;
}
