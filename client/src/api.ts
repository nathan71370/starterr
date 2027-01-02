// Calls to the server. A lost session sends the browser to the sign-in page.
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    const hasBody = init?.body !== undefined;
    res = await fetch(`/api${path}`, {
      method: init?.method ?? 'GET',
      headers: hasBody ? { 'content-type': 'application/json' } : undefined,
      body: hasBody ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ApiError(0, 'offline');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; loginUrl?: string };
  if (res.status === 401 && data.loginUrl) {
    window.location.href = data.loginUrl;
    return new Promise<T>(() => {});
  }
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'error');
  return data as T;
}

export interface Person { sub: string; name: string }
/** One line of the sample list. `due` is YYYY-MM-DD, `doneAt` a time in milliseconds once ticked. */
export interface Item { id: number; title: string; note: string | null; due: string | null; doneAt: number | null; createdBy: string }
export interface State {
  me: { sub: string; name: string; signedIn: boolean; accountHref?: string };
  /** Where the home button leads (the page the apps are reached from); no button without it. */
  homeHref?: string;
  people: Person[];
  /** The latest first. */
  items: Item[];
}

/** What the form of an item sends. */
export type ItemFields = Pick<Item, 'title' | 'note' | 'due'>;
