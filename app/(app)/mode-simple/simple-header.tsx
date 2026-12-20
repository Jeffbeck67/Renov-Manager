import Link from 'next/link';
import styles from './simple.module.css';

export default function SimpleHeader({ manager, title, caption, section }: {
  manager: boolean; title: string; caption: string; section: 'home' | 'projects' | 'independent';
}) {
  return <>
    <header className={styles.hero}><div>
      <p className={styles.brand}>RENOV MANAGER · MODE SIMPLE</p>
      <h1>{title}</h1><p>{caption}</p>
    </div>{section !== 'independent' && <Link className="button rm-primary" href="/a-faire?nouvelle=1#todo-title">+ Nouvelle tâche</Link>}</header>
    <nav aria-label="Mode simple" className={styles.nav}>
      <Link href="/mode-simple" aria-current={section === 'home' ? 'page' : undefined}>{manager ? 'À faire' : 'Mes tâches'}</Link>
      {manager && <Link href="/mode-simple?section=chantiers" aria-current={section === 'projects' ? 'page' : undefined}>Chantiers</Link>}
    </nav>
  </>;
}
