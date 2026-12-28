import type { State } from './api.ts';
import { locale, msgs, tr } from './i18n.ts';

const M = msgs({ you: 'toi', someone: 'quelqu’un' }, { you: 'you', someone: 'someone' });

/** Today on this device, YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** "14 mars 2027". */
export const longDay = (day: string): string =>
  new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${day}T00:00:00Z`));

/** How a person of the app is called on screen: "toi" for the viewer, their name otherwise. */
export function memberName(state: State, sub: string): string {
  if (sub === state.me.sub) return tr(M).you;
  return state.people.find((p) => p.sub === sub)?.name || tr(M).someone;
}
