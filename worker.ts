// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore `.open-next/worker.js` is generated at build time by `opennextjs-cloudflare build`.
import { default as handler } from "./.open-next/worker.js";
// Image codecs for src/lib/image-ops.ts. Workers only run WebAssembly that was
// compiled at upload time (an import), never bytes compiled at run time.
import jpegDec from "./node_modules/@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm";
import jpegEnc from "./node_modules/@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm";
// @ts-expect-error the package types describe the wasm-bindgen exports; Wrangler gives a Module.
import png from "./node_modules/@jsquash/png/codec/pkg/squoosh_png_bg.wasm";
import webpDec from "./node_modules/@jsquash/webp/codec/dec/webp_dec.wasm";
// @ts-expect-error the package types describe the wasm-bindgen exports; Wrangler gives a Module.
import resize from "./node_modules/@jsquash/resize/lib/resize/pkg/squoosh_resize_bg.wasm";

(globalThis as Record<string, unknown>).__K0BRA_IMAGE_WASM = { jpegDec, jpegEnc, png, webpDec, resize };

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
