import Link from 'next/link';
import { redirect } from 'next/navigation';
import ManagerNav from '@/components/ManagerNav';
import { Submit } from '@/components/Submit';
import { createClient } from '@/lib/supabase/server';
import TodoCheck from './todo-check';

const pagePath = '/a-faire';
const messages = {
  title: 'Saisissez un intitulé de 200 caractères maximum.',
  missing: 'Cette ligne n’est plus disponible. Actualisez votre liste.',
  save: 'La modification n’a pas été enregistrée. Réessayez.',
};

async function signedIn() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/connexion');
  return { db, user };
}

async function changeTodo(data: FormData) {
  'use server';
  const { db, user } = await signedIn();
  const action = data.get('action');

  if (action === 'add') {
    const title = data.get('title');
    const cleaned = typeof title === 'string' ? title.trim() : '';
    if (!cleaned || Array.from(cleaned).length > 200) redirect(pagePath + '?erreur=title');
    const result = await db.from('personal_todos').insert({ title: cleaned });
    if (result.error) redirect(pagePath + '?erreur=save');
    redirect(pagePath);
  }

  const id = data.get('id');
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
    redirect(pagePath + '?erreur=missing');
  }

  const done = data.get('done');
  if (action !== 'delete' && (action !== 'toggle' || (done !== 'yes' && done !== 'no'))) {
    redirect(pagePath + '?erreur=save');
  }

  const operation = action === 'delete'
    ? db.from('personal_todos').delete()
    : db.from('personal_todos').update({ is_done: done === 'yes' });
  const result = await operation.eq('id', id).eq('user_id', user.id).select('id').maybeSingle();
  if (result.error) redirect(pagePath + '?erreur=save');
  if (!result.data) redirect(pagePath + '?erreur=missing');
  redirect(pagePath);
}

type Todo = { id: string; title: string; is_done: boolean };

function TodoRows({ rows, heading, id }: { rows: Todo[]; heading: string; id: string }) {
  if (!rows.length) return null;
  return (
    <section aria-labelledby={id} className="rm-todo-section">
      <h2 id={id}>{heading} <span className="rm-count">{rows.length}</span></h2>
      <ul className="rm-todo-list">
        {rows.map(todo => (
          <li key={todo.id} className="rm-todo-row">
            <form action={changeTodo}>
              <input type="hidden" name="action" value="toggle" />
              <input type="hidden" name="id" value={todo.id} />
              <input type="hidden" name="done" value={todo.is_done ? 'no' : 'yes'} />
              <TodoCheck done={todo.is_done} title={todo.title} />
            </form>
            <span className={todo.is_done ? 'rm-todo-done' : undefined}>{todo.title}</span>
            <form action={changeTodo}>
              <input type="hidden" name="action" value="delete" />
              <input type="hidden" name="id" value={todo.id} />
              <Submit className="secondary" confirm={'Supprimer « ' + todo.title + ' » ?'}>Supprimer</Submit>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function PersonalTodos({ searchParams }: { searchParams: Promise<{ erreur?: string; nouvelle?: string }> }) {
  const { db, user } = await signedIn();
  const { erreur, nouvelle } = await searchParams;
  const [{ data, error }, { data: membership }] = await Promise.all([
    db.from('personal_todos').select('id,title,is_done')
      .eq('user_id', user.id)
      .order('is_done', { ascending: true })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true }),
    db.from('memberships').select('role').eq('user_id', user.id)
      .eq('active', true).eq('role', 'manager').limit(1).maybeSingle(),
  ]);
  const isManager = membership?.role === 'manager';
  const rows = (data ?? []) as Todo[];
  const errorMessage = erreur && Object.hasOwn(messages, erreur) ? messages[erreur as keyof typeof messages] : null;
  const unavailable = error?.code === 'PGRST205' || error?.code === '42P01';

  return (
    <div className={isManager ? "rm-workspace" : "rm-todo-standalone"}>
      {isManager && <ManagerNav active="personal-todos" />}
      <div className="rm-content">
        <header className="rm-heading">
          <div>
            <p className="rm-eyebrow">ORGANISATION</p>
            <h1>À faire</h1>
            <p>Votre liste personnelle, indépendante de vos chantiers.</p>
          </div>
          {!isManager && <Link href="/interventions">← Mes interventions</Link>}
        </header>
        <section className="rm-panel rm-todo-panel" aria-label="Liste personnelle">
          {error ? (
            <p role="alert">{unavailable ? 'La liste n’est pas encore activée dans cet environnement.' : 'Impossible de charger votre liste. Réessayez dans un instant.'}</p>
          ) : (
            <>
              {errorMessage && <p role="alert" className="notice error">{errorMessage}</p>}
              <form action={changeTodo} className="rm-todo-add">
                <input type="hidden" name="action" value="add" />
                <label htmlFor="todo-title">Nouvelle tâche
                  <input id="todo-title" name="title" placeholder="Ex. Acheter des cartouches de silicone" maxLength={200} autoFocus={nouvelle === '1'} required />
                </label>
                <Submit className="rm-primary">Ajouter</Submit>
              </form>
              {!rows.length && <p className="muted">Votre liste est vide. Ajoutez ce que vous voulez garder en tête.</p>}
              <TodoRows rows={rows.filter(todo => !todo.is_done)} heading="À cocher" id="todo-open" />
              <TodoRows rows={rows.filter(todo => todo.is_done)} heading="Terminées" id="todo-done" />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
