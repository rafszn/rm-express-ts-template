import {
  RabbitMQConnection,
  type IRabbitMQConnection,
  RabbitMQConnectionOptions,
} from "./rabbitmq-connection.js";
import { container } from "tsyringe";
import { Consumer } from "./consumer.js";
import { Publisher } from "./publisher.js";
import { MessagingTokens } from "../../tokens.js";
import type { IConsumer, IPublisher } from "../../types.js";
import logger from "../../../../../config.js";

/**
 * Initializes RabbitMQ for the service by:
 *
 * 1. Creating and establishing the RabbitMQ connection.
 * 2. Creating a confirm channel for publishing.
 * 3. Creating a standard channel for consuming.
 * 4. Creating the Publisher and Consumer abstractions.
 * 5. Registering them under the SAME tsyringe tokens every other adapter
 *    uses, so app code never has to know a driver was swapped in here.
 *
 * Usage:
 *
 *   await initRabbitMQMessaging(
 *     new RabbitMQConnectionOptions(
 *       env.RABBITMQ_HOST,
 *       Number(env.RABBITMQ_PORT),
 *       env.RABBITMQ_USERNAME,
 *       env.RABBITMQ_PASSWORD,
 *       env.RABBITMQ_VHOST,
 *     ),
 *   );
 *
 */
export async function initRabbitMQMessaging(
  options: RabbitMQConnectionOptions,
): Promise<IRabbitMQConnection> {
  if (
    !options ||
    !options.host ||
    !options.port ||
    !options.username ||
    !options.password
  ) {
    throw new Error(
      "[Messaging] RabbitMQ connection options are missing or incomplete.",
    );
  }

  /* Create and establish the RabbitMQ connection. */
  const connection = new RabbitMQConnection();

  await connection.connect(options);

  /* Publisher uses a ConfirmChannel so publish operations can wait for broker confirmation. */
  const publisherChannel = await connection.createConfirmChannel();

  /* Consumer uses a standard Channel for message consumption. */
  const consumerChannel = await connection.createChannel();

  const consumer = new Consumer(consumerChannel);
  const publisher = new Publisher(publisherChannel);

  connection.on("reconnected", async () => {
    try {
      const newPublisherChannel = await connection.createConfirmChannel();
      publisher.replaceChannel(newPublisherChannel);

      const newConsumerChannel = await connection.createChannel();
      await consumer.handleChannelReplaced(newConsumerChannel);

      logger.info(
        "[Messaging] RabbitMQ publisher/consumer channels rebuilt after reconnect.",
      );
    } catch (error) {
      logger.error(
        "[Messaging] Failed to rebuild RabbitMQ channels after reconnect.",
        error,
      );
    }
  });

  container.registerInstance<IRabbitMQConnection>(
    MessagingTokens.RabbitMQConnection,
    connection,
  );
  container.registerInstance<IPublisher>(MessagingTokens.Publisher, publisher);

  container.registerInstance<IConsumer>(MessagingTokens.Consumer, consumer);

  return connection;
}
