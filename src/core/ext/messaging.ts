import logger from "../../config.js";
import { initMessaging } from "../infrastructure/Messaging/index.js";

export const initializeMessaging = async () => {
  await initMessaging({
    driver: "memory",
    options: {
      defaultConcurrency: 5,
      onDeadLetter: (dl) => logger.error("Message dead-lettered", dl),
      onRejected: (d) => logger.error("Message rejected (queue full)", d),
    },
  });
};
