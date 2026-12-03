/**
 * Runs once when the server starts. The Node-only work lives in its own file and
 * is imported only in the Node.js runtime, so the Edge build (proxy.ts) never
 * compiles it.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { migrateOnStart } = await import('./lib/db/migrateOnStart');
    await migrateOnStart();
  }
}
