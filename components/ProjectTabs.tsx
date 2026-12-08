'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function ProjectTabs({ id, isManager }: { id: string; isManager: boolean }) {
  const path = usePathname();
  const tabs = [['', 'Tâches'], ['/photos', 'Photos'], ['/metre', 'Métré'],
    ...(isManager ? [['/devis', 'Devis']] : []), ['/reception', 'Réception']];
  return (
    <nav className="tabs">
      {tabs.map(([suffix, label]) => {
        const href = `/chantiers/${id}${suffix}`;
        return <Link key={suffix} href={href} aria-current={path === href ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
