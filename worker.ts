// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore `.open-next/worker.js` is generated at build time by `opennextjs-cloudflare build`.
import { default as handler } from "./.open-next/worker.js";

/**
 * Cloudflare Cron Triggers (see `triggers.crons` in wrangler.jsonc) mapped to
 * the same API routes Vercel Cron / cron-job.org already call. Requests reuse
 * the route's own CRON_SECRET guard, so no route logic changes.
 */
const CRON_ROUTES: Record<string, string> = {
  // Daily automations (abandoned checkouts, reviews, win-back, report).
  "0 7 * * *": "/api/cron/daily",
  // Prospecting CRM top-up (Anthropic).
  "30 5 * * *": "/api/cron/discover",
  // TikTok / Instagram / YouTube scheduled publishing clock.
  "*/5 * * * *": "/api/cron/tiktok",
};

type WorkerEnv = {
  CRON_SECRET?: string;
  SITE_URL?: string;
};

type ScheduledController = { cron: string };
type ExecutionContext = { waitUntil(promise: Promise<unknown>): void };
type WorkerFetch = (
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContext,
) => Response | Promise<Response>;

const worker = {
  fetch: (handler as { fetch: WorkerFetch }).fetch,

  async scheduled(controller: ScheduledController, env: WorkerEnv, ctx: ExecutionContext) {
    const path = CRON_ROUTES[controller.cron];
    if (!path) return;

    const origin = env.SITE_URL ?? "https://www.k0bra.store";
    const run = Promise.resolve()
      .then(() =>
        handler.fetch(
          new Request(new URL(path, origin), {
            headers: { authorization: `Bearer ${env.CRON_SECRET ?? ""}` },
          }),
          env,
          ctx,
        ),
      )
      .then(async (response: Response) => {
        if (!response.ok) {
          throw new Error(`Cron ${path} responded ${response.status}`);
        }
        // Drain the body so the route finishes before the invocation ends.
        await response.arrayBuffer();
      });

    ctx.waitUntil(run);
  },
};

export default worker;
