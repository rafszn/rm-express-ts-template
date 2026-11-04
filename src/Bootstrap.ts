import "reflect-metadata";
import { dbInit } from "./data/init.js";
import cfg from "./global/environment.config.js";
import { initCronJobs } from "./cron-jobs/index.js";
import { registerIoc } from "./core/ext/ioc-registration.js";
import { initializeMessaging } from "./core/ext/messaging.js";

async function bootstrap() {
  await dbInit();
  await registerIoc();
  initializeMessaging();
  const App = await import("./app.js");
  const app = new App.default();
  app.initialize();

  initCronJobs();
  const port = Number(cfg.PORT) || 8080;
  app.listen(port);
}

bootstrap();
