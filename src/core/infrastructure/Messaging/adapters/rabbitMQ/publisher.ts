import pRetry from "p-retry";
import { randomUUID } from "node:crypto";
import logger from "../../../../../config.js";
import type { ConfirmChannel, Options } from "amqplib";
import { EventMap, EventName } from "../../contracts/event-map.js";
import type { IPublisher as ISharedPublisher } from "../../types.js";

export interface PublishOptions {
  messageId?: string;
  persistent?: boolean;
  correlationId: string;
  headers?: Record<string, unknown>;
}

export interface PublisherRetryOptions {
  factor?: number;
  retries?: number;
  minTimeout?: number;
  maxTimeout?: number;
}

export type IPublisher = ISharedPublisher;

export class Publisher implements IPublisher {
  private readonly assertedExchanges = new Map<string, Promise<void>>();
  constructor(private channel: ConfirmChannel) {}

  public async publish<K extends EventName>(
    event: K,
    payload: EventMap[K],
    options: PublishOptions,
  ): Promise<void> {
    const messageId = options.messageId ?? randomUUID();

    const properties: Options.Publish = {
      messageId,
      type: event,
      timestamp: Date.now(),
      headers: options.headers,
      contentEncoding: "utf-8",
      contentType: "application/json",
      correlationId: options.correlationId,
      persistent: options.persistent ?? true,
    };

    const json = JSON.stringify(payload);
    if (json === undefined) {
      logger.error(
        `[Publisher.publish] Cannot publish "${String(event)}": payload is not serializable (got ${typeof payload})`,
      );
      throw new Error(
        `Cannot publish "${String(event)}": payload is not serializable (got ${typeof payload})`,
      );
    }
    const message = Buffer.from(json, "utf-8");

    await pRetry(
      async () => {
        await this.ensureExchangeAsserted(event);
        await this.publishMessage(event, message, properties);
      },
      {
        factor: 2,
        retries: 3,
        minTimeout: 250,
        maxTimeout: 5_000,

        onFailedAttempt: ({ error, attemptNumber, retriesLeft }) => {
          logger.error(
            `[RabbitMQ] Failed to publish "${String(event)}". ` +
              `Attempt ${attemptNumber}. ` +
              `${retriesLeft} retries remaining.`,
            error,
          );
        },
      },
    );

    logger.info("Message published", {
      event,
      messageId,
      correlationId: options.correlationId,
    });
  }

  private async ensureExchangeAsserted(event: string): Promise<void> {
    const existing = this.assertedExchanges.get(event);

    if (existing) {
      await existing;
      return;
    }

    const assertion = this.channel
      .assertExchange(event, "fanout", { durable: true })
      .then(() => undefined);

    this.assertedExchanges.set(event, assertion);

    try {
      await assertion;
    } catch (error) {
      this.assertedExchanges.delete(event);
      throw error;
    }
  }

  private async publishMessage(
    exchange: string,
    message: Buffer,
    properties: Options.Publish,
  ): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.channel.publish(exchange, "", message, properties, (error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }

  public replaceChannel(channel: ConfirmChannel): void {
    this.channel = channel;
    this.assertedExchanges.clear();
  }
}
