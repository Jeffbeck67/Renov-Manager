'use client';

import { useFormStatus } from 'react-dom';

export default function TodoCheck({ done, title }: { done: boolean; title: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="rm-todo-check"
      role="checkbox"
      aria-checked={done}
      aria-label={title}
      disabled={pending}
    >
      <span aria-hidden="true">{done ? '✓' : ''}</span>
    </button>
  );
}
