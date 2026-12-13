import { errorResponse } from "../../../../docs/shared.js";
import type { OpenApiDocFragment } from "../../../../docs/shared.js";

export const authOpenApiDoc: OpenApiDocFragment = {
  tags: [
    {
      name: "Auth",
      description: "Sign up, sign in, email verification, and password reset.",
    },
  ],
  components: {
    schemas: {
      // module-specific request/response schemas go here, same style
      // as ResolveNubanRequest / ResolvedNuban in your example
    },
  },
  paths: {
    "/auth": {
      get: {
        operationId: "getAuth",
        summary: "...",
        description:
          "Plain-language description of what this does and when you'd call it.",
        tags: ["Auth"],
        responses: {
          "200": {
            description: "...",
            content: {
              "application/json": {
                schema: { type: "object" /* ... */ },
                example: {
                  /* ... */
                },
              },
            },
          },
          "401": errorResponse("A valid signed in session is required."),
          default: errorResponse("The request could not be completed."),
        },
      },
    },
  },
};
