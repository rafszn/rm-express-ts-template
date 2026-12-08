import { container } from "tsyringe";
import { Consumer } from "./consumer.js";
import { Publisher } from "./publisher.js";
import logger from "../../../../../config.js";
import { MessagingTokens } from "../../tokens.js";
import type { IConsumer, IPublisher } from "../../types.js";
import { InMemoryBroker, type InMemoryBrokerOptions } from "./broker.js";

export function initInMemoryMessaging(
  options: InMemoryBrokerOptions = {},
): InMemoryBroker {
  const broker = new InMemoryBroker({ ...options });
  const publisher = new Publisher(broker);
  const consumer = new Consumer(broker);

  container.registerInstance(MessagingTokens.InMemoryBroker, broker);
  container.registerInstance<IPublisher>(MessagingTokens.Publisher, publisher);
  container.registerInstance<IConsumer>(MessagingTokens.Consumer, consumer);

  logger.info("[Messaging] In-memory broker initialized.");

  return broker;
}
