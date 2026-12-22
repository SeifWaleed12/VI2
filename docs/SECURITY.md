# Security

The general rules are in `AGENTS.md` section 1. This lists what is specific to Vi2.

- **Customer session:** the Medusa token is in the HttpOnly cookie `vi2_auth_token`; browser code reaches it only through the `/api/*` routes, which check the request origin.
- **Sign-in:** blocked for 15 minutes after 5 attempts per account, staff and customers. Passwords need at least 8 characters.
- **Carts and orders:** a registered customer's cart and order are reachable only with that customer's login.
- **Staff:** `admin` and `manager`; route protection is in `apps/backend/src/api/middlewares.ts`.
- **Order export:** disabled, because the file would be public.
- **Payments:** production checkout is disabled until a real provider is released.
- **Production startup:** strong `JWT_SECRET` and `COOKIE_SECRET`, `REDIS_URL` and the `S3_*` storage settings are required.
- **Proxy:** set `TRUSTED_PROXY_CLIENT_IP_HEADER` only when the proxy strips incoming copies and the origin is reachable only through it.
- **Webhooks:** verify signatures, and make handlers safe to receive twice.
