export const IOCTokens = {
  MailService: Symbol("MailService"),
  CacheService: Symbol("CacheService"),
  UserRepository: Symbol("UserRepository"),
  InboxRepository: Symbol("InboxRepository"),
  OutboxRepository: Symbol("OutboxRepository"),
  TransactionRunner: Symbol("TransactionRunner"),
} as const;
