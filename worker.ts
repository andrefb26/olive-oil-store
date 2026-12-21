// Cloudflare entry: OpenNext serves the site; the cron trigger calls the same
// cleanup route Vercel Cron used, with the same CRON_SECRET check.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- the file exists only after a build, so expect-error would fail once built
// @ts-ignore .open-next/worker.js only exists after `opennextjs-cloudflare build`.
import handler from "./.open-next/worker.js";

const worker = {
  fetch(request: Request, env: CloudflareEnv, ctx: unknown) {
    return handler.fetch(request, env, ctx);
  },
  async scheduled(_event: unknown, env: CloudflareEnv, ctx: unknown) {
    const request = new Request(new URL("/api/cron/cleanup", env.APP_URL), {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    const response: Response = await handler.fetch(request, env, ctx);
    if (!response.ok) throw new Error(`Cleanup failed: ${response.status} ${await response.text()}`);
  },
};

export default worker;
