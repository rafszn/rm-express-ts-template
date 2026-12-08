import { InboxRecord, InboxStatus } from "./types.js";
import { IInboxRepository } from "./inbox-repository.js";
import { MINUTE } from "../../../global/constants/time.js";
import { EventName } from "../Messaging/contracts/event-map.js";
import { Connection, Schema, Model, ClientSession } from "mongoose";

interface InboxDocument {
  _id: string; /* `${consumer}:${messageId}` */
  consumer: string;
  messageId: string;
  receivedAt: Date;
  attempts: number;
  payload: unknown;
  status: InboxStatus;
  eventType: EventName;
  processedAt: Date | null;
  lastError: string | null;
}

const inboxSchema = new Schema<InboxDocument>(
  {
    _id: { type: String },
    attempts: { type: Number, default: 0 },
    receivedAt: { type: Date, required: true },
    processedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    messageId: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    consumer: { type: String, required: true, index: true },
    eventType: { type: String, required: true, index: true },
    status: {
      index: true,
      type: String,
      default: "received",
      enum: ["received", "processed", "failed"],
    },
  },
  { timestamps: false }, // receivedAt/processedAt already cover this
);

function fromDocument(doc: InboxDocument): InboxRecord {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _id, consumer, ...rest } = doc;
  return rest as InboxRecord;
}

const DEFAULT_STALE_AFTER_MS = 10 * MINUTE;

export function createInboxRepository(
  connection: Connection,
  options: { consumer: string; staleAfterMs?: number },
): IInboxRepository {
  const InboxModel: Model<InboxDocument> =
    (connection.models.Inbox as Model<InboxDocument>) ||
    connection.model<InboxDocument>("Inbox", inboxSchema);
  const staleAfterMs = options?.staleAfterMs ?? DEFAULT_STALE_AFTER_MS;
  const { consumer } = options;
  const keyOf = (messageId: string) => `${consumer}:${messageId}`;

  return {
    async tryClaim(record, session) {
      const claimFields = {
        consumer,
        messageId: record.messageId,
        payload: record.payload,
        status: "received" as const,
        eventType: record.eventType,
        receivedAt: record.receivedAt,
      };

      try {
        await InboxModel.findOneAndUpdate(
          { _id: keyOf(record.messageId), status: "failed" },
          { $set: { ...claimFields, lastError: null }, $inc: { attempts: 1 } },
          {
            upsert: true,
            returnDocument: "after",
            session: session as ClientSession,
          },
        );
        return true;
      } catch (err: unknown) {
        if (!isDuplicateKeyError(err)) throw err;
      }

      const staleBefore = new Date(Date.now() - staleAfterMs);
      const reclaimed = await InboxModel.findOneAndUpdate(
        {
          _id: keyOf(record.messageId),
          status: "received",
          receivedAt: { $lt: staleBefore },
        },
        {
          $set: {
            ...claimFields,
            lastError:
              "reclaimed: previous attempt exceeded staleAfterMs without resolving",
          },
          $inc: { attempts: 1 },
        },
        { session: session as ClientSession, returnDocument: "after" },
      );
      return reclaimed !== null;
    },

    async markProcessed(messageId, session) {
      await InboxModel.updateOne(
        { _id: keyOf(messageId) },
        { status: "processed", processedAt: new Date() },
        { session: session as ClientSession },
      );
    },
    async markFailed(messageId, error, session) {
      await InboxModel.updateOne(
        { _id: keyOf(messageId) },
        { status: "failed", lastError: error },
        { session: session as ClientSession },
      );
    },
    async fetchFailed(limit) {
      const docs = await InboxModel.find({ consumer, status: "failed" })
        .limit(limit)
        .lean<InboxDocument[]>();
      return docs.map(fromDocument);
    },
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: number }).code === 11000
  );
}
