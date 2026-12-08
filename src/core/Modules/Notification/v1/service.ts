import logger from "../../../../config.js";
import { inject, injectable } from "tsyringe";
import {
  EventMap,
  EventName,
} from "../../../infrastructure/Messaging/contracts/event-map.js";
import { InboxRecord } from "../../../infrastructure/Inbox/types.js";
import { IOCTokens } from "../../../../global/constants/ioc-tokens.js";
import { MessageMetadata } from "../../../infrastructure/Messaging/types.js";
import { IInboxRepository } from "../../../infrastructure/Inbox/inbox-repository.js";
import { createInboxRecord } from "../../../infrastructure/Inbox/create-inbox-record.js";
import { MailServiceContract } from "../../../infrastructure/Mail/contracts/mail.contract.js";

@injectable()
export class NotificationService {
  constructor(
    @inject(IOCTokens.MailService)
    private readonly mailService: MailServiceContract,
    @inject(IOCTokens.InboxRepository)
    private readonly inboxRepository: IInboxRepository,
  ) {}

  async handleUserSignedUp(
    payload: EventMap["user.created"],
    metadata: MessageMetadata,
  ): Promise<void> {
    await this.processOnce("user.created", payload, metadata, async () => {
      await this.send({
        html: "user created",
        subject: "User created",
        toEmail: payload.email,
      });
    });
  }

  private async send(input: {
    toEmail: string;
    subject: string;
    html: string;
  }): Promise<void> {
    const result = await this.mailService.sendMail(input);

    if (!result.ok) {
      throw new Error(result.error);
    }
  }

  private async processOnce<K extends EventName>(
    eventType: K,
    payload: EventMap[K],
    metadata: MessageMetadata,
    action: () => Promise<void>,
  ): Promise<void> {
    const record = createInboxRecord<K>({
      payload,
      eventType,
      messageId: metadata.messageId,
    });
    const claimed = await this.inboxRepository.tryClaim(record as InboxRecord);

    if (!claimed) {
      return;
    }

    try {
      await action();
      await this.inboxRepository.markProcessed(metadata.messageId);
      logger.info("Notification message processed", {
        event: metadata.type,
        messageId: metadata.messageId,
        correlationId: metadata.correlationId,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Notification failed.";

      try {
        await this.inboxRepository.markFailed(metadata.messageId, message);
      } catch (markFailedError) {
        logger.error(
          markFailedError instanceof Error
            ? markFailedError
            : new Error("Could not mark notification message failed."),
          { messageId: metadata.messageId },
        );
      }

      throw error;
    }
  }
}

export default NotificationService;
