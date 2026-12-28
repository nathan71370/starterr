// Small pieces shared by the screens: icons, the side sheet, the texts of errors.
import { useEffect, type ReactNode } from 'react';
import { ApiError } from './api.ts';
import { msgs, tr } from './i18n.ts';

const M = msgs(
  {
    close: 'Fermer',
    errOffline: 'Pas de connexion.',
    errNotYours: 'Seule la personne qui a ajouté cet élément peut faire ça.',
    errGone: 'Cet élément n’est plus là.',
    errOther: 'Ça n’a pas marché. Réessaie.',
  },
  {
    close: 'Close',
    errOffline: 'No connection.',
    errNotYours: 'Only the person who added this item can do that.',
    errGone: 'This item is no longer there.',
    errOther: 'That did not work. Try again.',
  },
);

export function errorText(e: unknown): string {
  const t = tr(M);
  if (!(e instanceof ApiError)) return t.errOther;
  if (e.code === 'offline') return t.errOffline;
  if (e.code === 'not_found') return t.errGone;
  if (e.code === 'not_yours') return t.errNotYours;
  return t.errOther;
}

export const PATHS = {
  add: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  // The menu: a list (to do) and a ticked circle (done).
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  done: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6',
};

export const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet-wrap">
      <button type="button" className="sheet-scrim" aria-label={tr(M).close} onClick={onClose} />
      <aside className="sheet" role="dialog" aria-modal="true" aria-label={label}>
        <button type="button" className="sheet-close" aria-label={tr(M).close} onClick={onClose}><Icon d={PATHS.close} /></button>
        {children}
      </aside>
    </div>
  );
}
