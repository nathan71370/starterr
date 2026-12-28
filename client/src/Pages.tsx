// The two pages of the sample list: what is left to do, and what is done.
import { useState } from 'react';
import type { Item, State } from './api.ts';
import { longDay, memberName, today } from './format.ts';
import { msgs, tr } from './i18n.ts';
import { Icon, PATHS } from './ui.tsx';

const M = msgs(
  {
    emptyTitle: 'Rien à faire',
    emptyText: 'Cette liste est l’exemple fourni avec le modèle : ajoute un élément pour voir le chemin complet, de l’écran à la base.',
    emptyDone: 'Rien de coché pour l’instant.',
    add: 'Ajouter un élément',
    left: (n: number) => (n > 1 ? `${n} à faire` : `${n} à faire`),
    done: (n: number) => (n > 1 ? `${n} faits` : `${n} fait`),
    due: (day: string) => `Pour le ${day}`,
    late: 'En retard',
    addedBy: (name: string) => `Ajouté par ${name}`,
    tick: (title: string) => `Cocher : ${title}`,
    untick: (title: string) => `Décocher : ${title}`,
    edit: 'Modifier',
    remove: 'Supprimer',
    removeSure: 'Supprimer pour tout le monde ? Appuie encore.',
  },
  {
    emptyTitle: 'Nothing to do',
    emptyText: 'This list is the sample that comes with the template: add an item to see the whole path, from the screen to the database.',
    emptyDone: 'Nothing ticked yet.',
    add: 'Add an item',
    left: (n: number) => `${n} to do`,
    done: (n: number) => `${n} done`,
    due: (day: string) => `Due ${day}`,
    late: 'Late',
    addedBy: (name: string) => `Added by ${name}`,
    tick: (title: string) => `Tick: ${title}`,
    untick: (title: string) => `Untick: ${title}`,
    edit: 'Change',
    remove: 'Delete',
    removeSure: 'Delete for everyone? Tap again.',
  },
);

export interface ItemActions {
  onDone: (id: number, done: boolean) => void;
  onEdit: (id: number) => void;
  onRemove: (id: number) => void;
}

/** One line: the tick, the title, its note and day; whoever added it changes or deletes it. */
function ItemRow({ state, item, actions }: { state: State; item: Item; actions: ItemActions }) {
  const t = tr(M);
  const [sure, setSure] = useState(false);
  const done = item.doneAt !== null;
  return (
    <li className="item surface-block" data-done={done || undefined}>
      <button type="button" className="tick" role="checkbox" aria-checked={done} aria-label={(done ? t.untick : t.tick)(item.title)} onClick={() => actions.onDone(item.id, !done)}>
        {done && <Icon d={PATHS.check} size={18} />}
      </button>
      <div className="item-text">
        <h3>{item.title}</h3>
        {item.note && <p className="item-note">{item.note}</p>}
        <p className="item-foot muted">
          {item.due && <span>{t.due(longDay(item.due))}{!done && item.due < today() && <b> · {t.late}</b>}</span>}
          <span>{t.addedBy(memberName(state, item.createdBy))}</span>
          {item.createdBy === state.me.sub && (
            <span className="foot-actions">
              <button type="button" className="link" onClick={() => actions.onEdit(item.id)}>{t.edit}</button>
              <button type="button" className="link danger" onBlur={() => setSure(false)} onClick={() => (sure ? actions.onRemove(item.id) : setSure(true))}>{sure ? t.removeSure : t.remove}</button>
            </span>
          )}
        </p>
      </div>
    </li>
  );
}

export function TodoPage({ state, onAdd, actions }: { state: State; onAdd: () => void; actions: ItemActions }) {
  const t = tr(M);
  const left = state.items.filter((i) => i.doneAt === null);
  if (left.length === 0) {
    return (
      <div className="page">
        <div className="empty blank">
          <h2>{t.emptyTitle}</h2><p className="muted">{t.emptyText}</p>
          <button type="button" className="btn" onClick={onAdd}><Icon d={PATHS.add} size={18} />{t.add}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="page">
      {/* The one marked element of the app: the tilted yellow sticker with what is left to do. */}
      <p><span className="sticker left-sticker">{t.left(left.length)}</span></p>
      <ul className="items">{left.map((i) => <ItemRow key={i.id} state={state} item={i} actions={actions} />)}</ul>
    </div>
  );
}

export function DonePage({ state, actions }: { state: State; actions: ItemActions }) {
  const t = tr(M);
  // The last ticked first.
  const done = state.items.filter((i) => i.doneAt !== null).sort((a, b) => b.doneAt! - a.doneAt!);
  if (done.length === 0) return <div className="page"><div className="empty blank"><p className="muted">{t.emptyDone}</p></div></div>;
  return (
    <div className="page">
      <p className="count">{t.done(done.length)}</p>
      <ul className="items">{done.map((i) => <ItemRow key={i.id} state={state} item={i} actions={actions} />)}</ul>
    </div>
  );
}
