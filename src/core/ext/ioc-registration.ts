import { container } from "tsyringe";
import logger from "../../config.js";
import {
  UserRepository,
  IUserRepository,
} from "../../data/models/user/index.js";
import { IOCTokens } from "../../global/constants/ioc-tokens.js";
import { cacheService } from "../infrastructure/Cache/service.js";
import { TransactionRunner } from "../../data/transactions/types.js";
import { withTransaction } from "../../data/transactions/mongo/index.js";
import { CacheService } from "../infrastructure/Cache/contracts/cache.contract.js";

export const registerIoc = async (): Promise<void> => {
  container.register<CacheService>(IOCTokens.CacheService, {
    useValue: cacheService,
  });

  container.register<TransactionRunner>(IOCTokens.TransactionRunner, {
    useValue: withTransaction,
  });

  container.register<IUserRepository>(IOCTokens.UserRepository, UserRepository);

  logger.info("IOC Containers Initialized.");
};
