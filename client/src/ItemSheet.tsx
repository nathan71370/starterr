// The form that adds an item or changes one.
import { useState, type FormEvent } from 'react';
import { DateField } from '@azrodorza/inkrr/react';
import type { Item, ItemFields } from './api.ts';
import { lang, msgs, tr } from './i18n.ts';
import { Sheet } from './ui.tsx';

const M = msgs(
  {
    newTitle: 'Nouvel élément',
    editTitle: 'Modifier l’élément',
    title: 'Titre',
    note: 'Note',
    due: 'Pour le',
    optional: 'facultatif',
    cancel: 'Annuler',
    save: 'Enregistrer',
    add: 'Ajouter',
  },
  {
    newTitle: 'New item',
    editTitle: 'Change the item',
    title: 'Title',
    note: 'Note',
    due: 'Due',
    optional: 'optional',
    cancel: 'Cancel',
    save: 'Save',
    add: 'Add',
  },
);

interface Props {
  /** The item being changed; none for a new one. */
  item?: Item;
  onSubmit: (f: ItemFields) => Promise<boolean>;
  onClose: () => void;
}

export function ItemSheet({ item, onSubmit, onClose }: Props) {
  const t = tr(M);
  const [title, setTitle] = useState(item?.title ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [due, setDue] = useState(item?.due ?? '');
  const [busy, setBusy] = useState(false);
  const ready = !busy && title.trim() !== '';
  const heading = item ? t.editTitle : t.newTitle;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    if (!(await onSubmit({ title: title.trim(), note: note.trim() || null, due: due || null }))) setBusy(false);
  };
  return (
    <Sheet label={heading} onClose={onClose}>
      <div className="sheet-head"><h2>{heading}</h2></div>
      <form className="form" onSubmit={submit}>
        <label><span>{t.title}</span><input className="field" value={title} maxLength={120} required autoFocus autoComplete="off" onChange={(e) => setTitle(e.target.value)} /></label>
        <label><span>{t.note}</span><textarea className="textarea" value={note} maxLength={1000} placeholder={t.optional} onChange={(e) => setNote(e.target.value)} /></label>
        {/* Never a native date field: its format follows the browser, not the app. */}
        <label><span>{t.due}</span><DateField value={due} onChange={setDue} lang={lang.get()} /></label>
        <div className="form-actions">
          <button type="button" className="btn btn-quiet" onClick={onClose}>{t.cancel}</button>
          <button type="submit" className="btn" disabled={!ready}>{item ? t.save : t.add}</button>
        </div>
      </form>
    </Sheet>
  );
}
