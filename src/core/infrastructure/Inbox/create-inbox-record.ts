import { InboxRecordFor, NewInboxRecord } from "./types.js";
import { EventName } from "../Messaging/contracts/event-map.js";

export function createInboxRecord<K extends EventName>(
  input: NewInboxRecord<K>,
): InboxRecordFor<K> {
  return {
    attempts: 0,
    lastError: null,
    processedAt: null,
    status: "received",
    receivedAt: new Date(),
    ...input,
  };
}
