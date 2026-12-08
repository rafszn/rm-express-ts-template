import { mongoConnection } from "../../init.js";
import cfg from "../../../global/environment.config.js";
import { createInboxRepository } from "../../../core/infrastructure/Inbox/mongoose-inbox-repository.js";

export const inboxRepository = createInboxRepository(mongoConnection, {
  consumer: cfg.APP_NAME,
});
