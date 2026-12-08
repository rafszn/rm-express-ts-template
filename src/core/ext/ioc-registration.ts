import { container } from "tsyringe";
import logger from "../../config.js";
import {
  UserRepository,
  IUserRepository,
} from "../../data/models/user/index.js";
import MailService from "../infrastructure/Mail/service.js";
import { IOCTokens } from "../../global/constants/ioc-tokens.js";
import { cacheService } from "../infrastructure/Cache/service.js";
import { TransactionRunner } from "../../data/transactions/types.js";
import { withTransaction } from "../../data/transactions/mongo/index.js";
import { IInboxRepository } from "../infrastructure/Inbox/inbox-repository.js";
import { IOutboxRepository } from "../infrastructure/Outbox/outbox-repository.js";
import { CacheService } from "../infrastructure/Cache/contracts/cache.contract.js";
import { inboxRepository } from "../../data/models/inbox/inbox.moongoose-repository.js";
import { MailServiceContract } from "../infrastructure/Mail/contracts/mail.contract.js";
import { outboxRepository } from "../../data/models/outbox/outbox.mongoose-repository.js";

export const registerIoc = async (): Promise<void> => {
  container.registerInstance<IInboxRepository>(
    IOCTokens.InboxRepository,
    inboxRepository,
  );

  container.registerInstance<IOutboxRepository>(
    IOCTokens.OutboxRepository,
    outboxRepository,
  );

  container.registerInstance<MailServiceContract>(
    IOCTokens.MailService,
    MailService,
  );

  container.register<CacheService>(IOCTokens.CacheService, {
    useValue: cacheService,
  });

  container.register<TransactionRunner>(IOCTokens.TransactionRunner, {
    useValue: withTransaction,
  });

  container.register<IUserRepository>(IOCTokens.UserRepository, UserRepository);

  logger.info("IOC Containers Initialized.");
};
