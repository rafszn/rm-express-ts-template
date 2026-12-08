import {
  initInMemoryMessaging,
  InMemoryBrokerOptions,
} from "./adapters/inMemory/index.js";
import {
  initRabbitMQMessaging,
  RabbitMQConnectionOptions,
} from "./adapters/rabbitMQ/index.js";

export type MessagingConfig =
  | { driver: "memory"; options?: InMemoryBrokerOptions }
  | { driver: "rabbitmq"; options: RabbitMQConnectionOptions };

/**
 * Single entry point for the whole module.
 *
 *   await initMessaging({ driver: "memory" });
 *
 *   await initMessaging({
 *     driver: "rabbitmq",
 *     options: new RabbitMQConnectionOptions(
 *       env.RABBITMQ_HOST,
 *       Number(env.RABBITMQ_PORT),
 *       env.RABBITMQ_USERNAME,
 *       env.RABBITMQ_PASSWORD,
 *       env.RABBITMQ_VHOST,
 *     ),
 *   });
 *
 *
 *   await initMessaging({ driver: "memory" });
 */
export async function initMessaging(config: MessagingConfig): Promise<void> {
  switch (config.driver) {
    case "memory":
      initInMemoryMessaging(config.options);
      return;
    case "rabbitmq":
      await initRabbitMQMessaging(config.options);
      return;
    default: {
      const exhaustive: never = config;
      throw new Error(
        `[Messaging] Unknown driver: ${JSON.stringify(exhaustive)}`,
      );
    }
  }
}
