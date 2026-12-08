import { remove } from '@/app/(app)/actions';
import { Submit } from './Submit';

export function Delete({ table, id, back, label = 'Supprimer', confirm = 'Confirmer la suppression ?' }:
  { table: string; id: string; back: string; label?: string; confirm?: string }) {
  return (
    <form action={remove}>
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <Submit className="link" confirm={confirm}>{label}</Submit>
    </form>
  );
}
