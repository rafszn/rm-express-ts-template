import { z } from "zod";
import dotenv from "dotenv";

const envFile = `.env.${process.env.NODE_ENV || "development"}`;
dotenv.config({ path: envFile });

const envSchema = z.object({
  APP_NAME: z.string().default("platform-api"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z
    .string()
    .transform((s) => parseInt(s, 10))
    .default(5000),

  /* ---------- mongo ---------- */
  MONGO_URL: z.string().optional(),

  /* ---------- resend ---------- */
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM: z.string().optional(),

  /* ---------- cloudinary ---------- */
  CLOUDINARY_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  /* ---------- cloudfare r2 ---------- */
  R2_ACCOUNT_ID: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_PUBLIC_BASE_URL: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),

  /* ---------- cache config ---------- */
  CACHE_DRIVER: z.enum(["redis", "memory"]).default("memory"),
  REDIS_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Environment validation failed:", parsed.error.format());
  throw new Error("Invalid environment variables");
}

const cfg = parsed.data;

export default cfg;
