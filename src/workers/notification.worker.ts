import { inject, injectable } from "tsyringe";
import {
  type IConsumer,
  MessagingTokens,
} from "../core/infrastructure/Messaging/index.js";
import {
  EventMap,
  EventName,
} from "../core/infrastructure/Messaging/contracts/event-map.js";
import { MessageMetadata } from "../core/infrastructure/Messaging/types.js";
import NotificationService from "../core/Modules/Notification/v1/service.js";
import { QUEUES } from "../core/infrastructure/Messaging/contracts/queues.js";

const RETRY = {
  factor: 2,
  maxRetries: 3,
  maxDelayMs: 30_000,
  initialDelayMs: 1_000,
};

@injectable()
export class NotificationWorker {
  constructor(
    @inject(MessagingTokens.Consumer)
    private readonly consumer: IConsumer,

    @inject(NotificationService)
    private readonly notification: NotificationService,
  ) {}

  async start(): Promise<void> {
    const bind = <K extends EventName>(
      event: K,
      handler: (p: EventMap[K], m: MessageMetadata) => Promise<void>,
    ) =>
      this.consumer.subscribe(QUEUES.DEFAULT, event, handler, {
        retry: RETRY,
        concurrency: 5,
      });

    await bind("user.created", (payload, metadata) =>
      this.notification.handleUserSignedUp(payload, metadata),
    );
  }

  async stop(): Promise<void> {
    await this.consumer.close();
  }
}
