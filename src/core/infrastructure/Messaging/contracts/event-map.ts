export interface EventMap {
  "user.created": {
    userId: string;
    email: string;
  };
}

export type EventName = keyof EventMap;
