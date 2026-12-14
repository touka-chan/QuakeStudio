import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* ==========================================================================
   Vercel SPA fallback.

   Vercel reads vercel.json from the project's Root Directory. The deployed
   project uses `apps/web` as its root, so the rewrite must live there:
   with only the repository-root vercel.json present, a direct visit to
   /admin on the production deployment returned Vercel's 404 page instead
   of the app shell (App.tsx keys the admin bundle off the pathname, so
   /admin has to serve index.html like every other client route).

   The root file is kept for repo-root deployments and must not drift from
   the apps/web one.
   ========================================================================== */

const WEB_CONFIG = join(process.cwd(), 'apps/web/vercel.json');
const ROOT_CONFIG = join(process.cwd(), 'vercel.json');

type VercelConfig = {
  rewrites?: { source: string; destination: string }[];
};

function rewritesOf(path: string): { source: string; destination: string }[] {
  expect(existsSync(path), `${path} is missing`).toBe(true);
  return (JSON.parse(readFileSync(path, 'utf8')) as VercelConfig).rewrites ?? [];
}

describe('vercel.json SPA rewrite', () => {
  it('serves index.html for client routes such as /admin (apps/web config)', () => {
    expect(rewritesOf(WEB_CONFIG)).toContainEqual({
      source: '/(.*)',
      destination: '/index.html',
    });
  });

  it('keeps the repository-root config in sync', () => {
    expect(rewritesOf(ROOT_CONFIG)).toContainEqual({
      source: '/(.*)',
      destination: '/index.html',
    });
  });
});
