'use client';
import {useTranslate} from '@/components/Language';
import { useFormStatus } from 'react-dom';

export function Submit({ children, className, confirm }: { children: React.ReactNode; className?: string; confirm?: string }) {
  const { pending } = useFormStatus();
  const t=useTranslate();
  return (
    <button type="submit" className={className} disabled={pending}
      onClick={(e) => { if (confirm && !window.confirm(t(confirm))) e.preventDefault(); }}>
      {typeof children==='string'?t(children):children}
    </button>
  );
}
