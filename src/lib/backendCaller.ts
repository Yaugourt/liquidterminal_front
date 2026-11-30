import { env } from "@/lib/env";

/**
 * How the backend knows a call comes from this server (the share tiles, the
 * page metadata, the sitemap, llms-full.txt) and not from an unknown caller.
 *
 * The backend counts who calls which route, and will give unknown callers a
 * small limit. A browser page is known by the origin the browser sends. This
 * server sends none: it adds `X-LT-Caller` with a key both sides hold
 * (`BACKEND_CALLER_KEY` here, `FRONT_SERVER_CALLER_KEY` on the backend).
 *
 * The key is a secret:
 * - it has no `NEXT_PUBLIC_` prefix, so Next.js never puts it in a browser
 *   bundle (`process.env.BACKEND_CALLER_KEY` is undefined there);
 * - it is only ever sent to the backend's own origin. Fonts, images and any
 *   third-party address go out without it.
 *
 * Without the variable nothing changes: the calls go out as before and the
 * backend counts them as unknown.
 */
const BACKEND_CALLER_HEADER = "X-LT-Caller";

function backendOrigin(): string | null {
  try {
    return new URL(env.NEXT_PUBLIC_API).origin;
  } catch {
    return null;
  }
}

/** `init` with the caller key added when `url` is the backend's, `init` as it is otherwise. */
export function withBackendCaller(url: string, init?: RequestInit): RequestInit | undefined {
  const key = process.env.BACKEND_CALLER_KEY;
  if (!key || typeof window !== "undefined") return init;

  let origin: string;
  try {
    origin = new URL(url).origin;
  } catch {
    return init;
  }
  if (origin !== backendOrigin()) return init;

  const headers = new Headers(init?.headers);
  headers.set(BACKEND_CALLER_HEADER, key);
  return { ...init, headers };
}

/** `fetch` for server code: a call to the backend carries the caller key, any other call is untouched. */
export function serverFetch(url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, withBackendCaller(url, init));
}
