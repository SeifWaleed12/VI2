import { configuredSecret } from "./src/lib/secrets"
import { notificationModule } from "./src/lib/notification-config"
import { BOUNDED_REDIS_OPTIONS, redisModules } from "./src/lib/redis-config"
import { fileModules } from "./src/lib/file-config"
import { fulfillmentModules } from "./src/lib/bosta-config"
import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())
const jwtSecret = configuredSecret("JWT_SECRET")

module.exports = defineConfig({
  featureFlags: { rbac: true, translation: true },
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    // Login sessions live in Redis, so they survive a backend restart. With Redis
    // down, requests that carry a session fail fast instead of hanging.
    redisUrl: process.env.NODE_ENV === "test" ? undefined : process.env.REDIS_URL?.trim() || undefined,
    redisOptions: BOUNDED_REDIS_OPTIONS,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret,
      cookieSecret: configuredSecret("COOKIE_SECRET"),
      // Medusa JWT cryptographic expiration (format: e.g. "86400s", "1d")
      jwtExpiresIn: process.env.JWT_ACCESS_TOKEN_TTL
        ? `${process.env.JWT_ACCESS_TOKEN_TTL}s`
        : '1d',
    }
  },
  modules: [
    { resolve: "@medusajs/medusa/auth", options: { providers: [{ resolve: "./src/modules/secure-emailpass", id: "emailpass", options: { credentialStampSecret: jwtSecret } }] } },
    { resolve: "./src/modules/account-security" },
    { resolve: "@medusajs/medusa/translation" },
    { resolve: "./src/modules/product-review" },
    {
      resolve: "./src/modules/brand",
    },
    {
      resolve: "./src/modules/eda",
    },
    {
      resolve: "./src/modules/loyalty",
    },
    { resolve: "./src/modules/uploaded-media" },
    // The rbac flag above turns on role checks, but Medusa builds its default
    // module list before core flags are registered, so the default RBAC entry is
    // always disabled. Listing it here overrides that entry and loads the module.
    {
      resolve: "@medusajs/medusa/rbac",
    },
    notificationModule(),
    ...redisModules(),
    ...fileModules(),
    ...fulfillmentModules(),
  ],
})
