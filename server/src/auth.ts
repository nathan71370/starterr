// Sign-in goes through an OpenID Connect provider (the `oidc-app-auth` package serves /auth/*).
// AUTH_MODE=none opens everything to one nameless person: local development, or an instance already protected.
import type { Context, MiddlewareHandler } from 'hono';
import type { OidcAuth } from 'oidc-app-auth';
import { oidcAuth, userOf } from 'oidc-app-auth/hono';

export interface Viewer {
  /** Stable identifier of the person: what they add hangs on it. */
  sub: string;
  name: string;
  /** False when there is no sign-in at all: the interface then shows no account and no sign-out. */
  signedIn: boolean;
  /** Link to the person's account page at the provider; only with sign-in. */
  accountHref?: string;
}

/** Lets a request through with a viewer set, or answers itself. /api/health is mounted outside. */
export type Guard = MiddlewareHandler;

const VIEWER = 'viewer';
export const viewerOf = (c: Context): Viewer => c.get(VIEWER as never) as Viewer;

export const viewerGuard =
  (viewer: Viewer): Guard =>
  (c, next) => {
    c.set(VIEWER as never, viewer as never);
    return next();
  };

export const openGuard: Guard = viewerGuard({ sub: 'local', name: '', signedIn: false });

/** Everyone the provider lets in sees everything; each person only changes what they added. */
export function oidcGuard(auth: OidcAuth): Guard {
  const guard = oidcAuth(auth);
  return (c, next) =>
    guard(c, async () => {
      const user = userOf(c)!;
      c.set(VIEWER as never, { sub: user.sub, name: user.name, signedIn: true, accountHref: auth.accountPath() } satisfies Viewer as never);
      await next();
    });
}
