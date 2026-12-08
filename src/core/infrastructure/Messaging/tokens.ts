export const MessagingTokens = {
  Consumer: Symbol("Messaging.Consumer"),
  Publisher: Symbol("Messaging.Publisher"),
  InMemoryBroker: Symbol("Messaging.InMemoryBroker"),
  RabbitMQConnection: Symbol("Messaging.RabbitMQConnection"),
} as const;
