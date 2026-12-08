import type { MessagingConfig } from "./init.js";
import { RabbitMQConnectionOptions } from "./adapters/rabbitMQ/index.js";

/**
 * Reads MESSAGING_DRIVER (+ RabbitMQ env vars when needed) and builds the
 * config object initMessaging() expects.
 *
 *   await initMessaging<MyEventMap>(messagingConfigFromEnv());
 *
 * MESSAGING_DRIVER=memory            -> no other vars required
 * MESSAGING_DRIVER=rabbitmq          -> requires RABBITMQ_HOST/PORT/USERNAME/PASSWORD
 */
export function messagingConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): MessagingConfig {
  const driver = (env.MESSAGING_DRIVER ?? "memory").toLowerCase();

  if (driver === "rabbitmq") {
    const required = [
      "RABBITMQ_HOST",
      "RABBITMQ_PORT",
      "RABBITMQ_USERNAME",
      "RABBITMQ_PASSWORD",
    ] as const;

    const missing = required.filter((key) => !env[key]);
    if (missing.length > 0) {
      throw new Error(
        `[Messaging] MESSAGING_DRIVER=rabbitmq but missing env var(s): ${missing.join(", ")}`,
      );
    }

    return {
      driver: "rabbitmq",
      options: new RabbitMQConnectionOptions(
        env.RABBITMQ_HOST!,
        Number(env.RABBITMQ_PORT),
        env.RABBITMQ_USERNAME!,
        env.RABBITMQ_PASSWORD!,
        env.RABBITMQ_VHOST ?? "/",
      ),
    };
  }

  if (driver === "memory") {
    return { driver: "memory" };
  }

  throw new Error(`[Messaging] Unknown MESSAGING_DRIVER: "${driver}"`);
}
