import { openApiDocs } from "./registry.js";
import { sharedComponents } from "./shared.js";
import cfg from "../global/environment.config.js";

const mergedTags = openApiDocs.flatMap((doc) => doc.tags ?? []);

const mergedSchemas = openApiDocs.reduce(
  (schemas, doc) => ({ ...schemas, ...(doc.components?.schemas ?? {}) }),
  {} as Record<string, unknown>,
);

const mergedPaths = openApiDocs.reduce(
  (paths, doc) => ({ ...paths, ...doc.paths }),
  {} as Record<string, unknown>,
);

export const swaggerSpec = {
  openapi: "3.0.3",

  info: {
    title: "API",
    version: "1.0.0",
    description: "API documentation",
  },

  servers: [
    {
      url: `http://localhost:${cfg.PORT}/v1`,
      description: "Local development server",
    },
  ],

  tags: mergedTags,

  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      ...sharedComponents.schemas,
      ...mergedSchemas,
    },
  },

  security: [{ bearerAuth: [] }],

  paths: mergedPaths,
};
