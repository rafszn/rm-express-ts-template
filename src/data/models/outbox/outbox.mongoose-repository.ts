import { mongoConnection } from "../../init.js";
import cfg from "../../../global/environment.config.js";
import { createOutboxRepository } from "../../../core/infrastructure/Outbox/mongoose-outbox-repository.js";

export const outboxRepository = createOutboxRepository(mongoConnection, {
  service: cfg.APP_NAME,
});
