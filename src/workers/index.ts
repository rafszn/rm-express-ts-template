import { container } from "tsyringe";
import { NotificationWorker } from "./notification.worker.js";

export const initializeWorkers = async () => {
  const notificationWorker = container.resolve(NotificationWorker);

  await notificationWorker.start();
};
