/**
 * Your project's own event contract — NOT shared across projects. Keep one
 * of these per app (same as the two zips you had each shipped their own).
 * It's just a plain type, so it works unchanged with either driver:
 *
 *   initMessaging<EventMap>({ driver: "memory" });
 *   container.resolve<IPublisher<EventMap>>(MessagingTokens.Publisher);
 */
export interface EventMap {
  "user.created": {
    userId: string;
    email: string;
  };
}

export type EventName = keyof EventMap;
