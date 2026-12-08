import "reflect-metadata";
import { dbInit } from "./data/init.js";
import cfg from "./global/environment.config.js";
import { initCronJobs } from "./cron-jobs/index.js";
import { initializeWorkers } from "./workers/index.js";
import { registerIoc } from "./core/ext/ioc-registration.js";
import { initializeMessaging } from "./core/ext/messaging.js";
import { outboxWorker } from "./core/ext/outbox-publisher.js";

async function bootstrap() {
  await dbInit();
  await registerIoc();
  await initializeMessaging();
  await initializeWorkers();

  const App = await import("./app.js");
  const app = new App.default();
  outboxWorker.start();
  app.initialize();

  initCronJobs();
  const port = Number(cfg.PORT) || 8080;
  app.listen(port);
}

bootstrap();
