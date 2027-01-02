import { useCallback, useEffect, useState } from 'react';
import { createTheme } from '@azrodorza/inkrr';
import { HomeLink, LangToggle, ThemeToggle } from '@azrodorza/inkrr/react';
import { api, type ItemFields, type State } from './api.ts';
import { lang, msgs, tr, useLang } from './i18n.ts';
import { ItemSheet } from './ItemSheet.tsx';
import { DonePage, TodoPage, type ItemActions } from './Pages.tsx';
import { errorText, Icon, PATHS } from './ui.tsx';

const theme = createTheme('starterr');

const M = msgs(
  {
    navLabel: 'Pages',
    todo: 'À faire',
    done: 'Fait',
    add: 'Ajouter un élément',
    addShort: 'Ajouter',
    loading: 'Chargement…',
    retry: 'Réessayer',
    added: 'Élément ajouté.',
    removed: 'Élément supprimé.',
    signedIn: (name: string) => `Connecté : ${name}.`,
    account: 'Mon compte',
    signOut: 'Se déconnecter',
  },
  {
    navLabel: 'Pages',
    todo: 'To do',
    done: 'Done',
    add: 'Add an item',
    addShort: 'Add',
    loading: 'Loading…',
    retry: 'Try again',
    added: 'Item added.',
    removed: 'Item deleted.',
    signedIn: (name: string) => `Signed in: ${name}.`,
    account: 'My account',
    signOut: 'Sign out',
  },
);

// Pages live in the hash: #/ and #/done.
type Page = 'todo' | 'done';
const pageOf = (): Page => (window.location.hash.replace(/^#\/?/, '') === 'done' ? 'done' : 'todo');

/** The sheet on screen. */
type Open = { kind: 'new' } | { kind: 'edit'; id: number } | null;

export default function App() {
  useLang();
  const t = tr(M);
  const [state, setState] = useState<State | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [page, setPage] = useState<Page>(pageOf);
  const [open, setOpen] = useState<Open>(null);

  const load = useCallback(async (quiet = false) => {
    try {
      setState(await api<State>('/state'));
      setFailed(null);
    } catch (e) {
      if (!quiet) setFailed(errorText(e));
    }
  }, []);
  useEffect(() => {
    void load();
    // Someone else may have changed the list meanwhile: refresh when coming back.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    const onHash = () => setPage(pageOf());
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('hashchange', onHash);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('hashchange', onHash);
    };
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  /** Every change answers with the whole state. */
  const change = useCallback(async <T extends State = State>(path: string, method: string, body?: unknown): Promise<T | null> => {
    try {
      const next = await api<T>(path, { method, body });
      setState(next);
      return next;
    } catch (e) {
      setToast(errorText(e));
      void load(true);
      return null;
    }
  }, [load]);

  const close = useCallback(() => setOpen(null), []);
  const newItem = () => setOpen({ kind: 'new' });
  const editing = open?.kind === 'edit' ? (state?.items.find((i) => i.id === open.id) ?? null) : null;

  const addItem = async (fields: ItemFields): Promise<boolean> => {
    if (!(await change('/items', 'POST', fields))) return false;
    setToast(t.added);
    close();
    if (page !== 'todo') window.location.hash = '#/';
    return true;
  };
  const actions: ItemActions = {
    onDone: (id, done) => void change(`/items/${id}/done`, 'PUT', { done }),
    onEdit: (id) => setOpen({ kind: 'edit', id }),
    onRemove: (id) => void change(`/items/${id}`, 'DELETE').then((next) => next && setToast(t.removed)),
  };

  const tab = (to: Page, href: string, icon: string, label: string, short = label) => (
    <li><a href={href} aria-current={page === to ? 'page' : undefined}><Icon d={icon} /><span className="wide">{label}</span><span className="narrow">{short}</span></a></li>
  );
  return (
    <div className="shell">
      <nav className="nav" aria-label={t.navLabel}>
        <a className="wordmark" href="#/">Starterr</a>
        <ul>
          {tab('todo', '#/', PATHS.list, t.todo)}
          {tab('done', '#/done', PATHS.done, t.done)}
        </ul>
      </nav>
      <div className="pane">
        <header className="bar">
          <h1>{t[page]}</h1>
          <div className="top-tools">
            {state && (
              <button type="button" className="btn btn-sm bar-add" onClick={newItem}>
                <Icon d={PATHS.add} size={18} /><span className="wide">{t.add}</span><span className="narrow">{t.addShort}</span>
              </button>
            )}
            {state?.homeHref && <HomeLink href={state.homeHref} lang={lang.get()} />}
            <LangToggle lang={lang} /><ThemeToggle theme={theme} lang={lang.get()} />
          </div>
        </header>
        <main className="main">
          {!state && !failed && <div className="empty muted">{t.loading}</div>}
          {!state && failed && <div className="empty"><p>{failed}</p><button type="button" className="btn" onClick={() => void load()}>{t.retry}</button></div>}
          {state && page === 'todo' && <TodoPage state={state} onAdd={newItem} actions={actions} />}
          {state && page === 'done' && <DonePage state={state} actions={actions} />}
          {state?.me.signedIn && (
            <footer className="foot muted">
              <form method="post" action="/auth/logout"><span>{t.signedIn(state.me.name)}</span> {state.me.accountHref && <a className="link" href={state.me.accountHref}>{t.account}</a>} <button type="submit" className="link">{t.signOut}</button></form>
            </footer>
          )}
        </main>
      </div>

      {state && open?.kind === 'new' && <ItemSheet onSubmit={addItem} onClose={close} />}
      {state && editing && (
        <ItemSheet
          key={editing.id}
          item={editing}
          onSubmit={async (f) => {
            const ok = (await change(`/items/${editing.id}`, 'PATCH', f)) !== null;
            if (ok) close();
            return ok;
          }}
          onClose={close}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
