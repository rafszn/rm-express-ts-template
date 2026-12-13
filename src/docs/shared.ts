export type OpenApiDocFragment = {
  tags?: { name: string; description?: string }[];
  components?: { schemas?: Record<string, unknown> };
  paths: Record<string, unknown>;
};

export const sharedComponents = {
  schemas: {
    ErrorEnvelope: {
      type: "object",
      required: ["success", "message"],
      properties: {
        success: { type: "boolean", enum: [false] },
        message: { type: "string" },
        errors: {
          type: "array",
          items: {
            type: "object",
            required: ["field", "message"],
            properties: {
              field: { type: "string" },
              message: { type: "string" },
            },
          },
        },
        code: { type: "string" },
      },
    },
  },
};

export const errorResponse = (description: string) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ErrorEnvelope" },
      example: {
        success: false,
        message: "The request could not be completed",
      },
    },
  },
});
