import {Tr} from '@/components/Language';
import Link from 'next/link';
import styles from './simple.module.css';

export default function SimpleHeader({ manager, title, caption, section }: {
  manager: boolean; title: string; caption: string; section: 'home' | 'projects' | 'independent';
}) {
  return <>
    <header className={styles.hero}><div>
      <p className={styles.brand}><Tr text={"RENOV MANAGER · MODE SIMPLE"}/></p>
      <h1><Tr text={title}/></h1><p><Tr text={caption}/></p>
    </div>{section !== 'independent' && <Link className="button rm-primary" href="/a-faire?nouvelle=1#todo-title"><Tr text={"+ Nouvelle tâche"}/></Link>}</header>
    <nav aria-label="Mode simple" className={styles.nav}>
      <Link href="/mode-simple" aria-current={section === 'home' ? 'page' : undefined}><Tr text={manager ? 'À faire' : 'Mes tâches'}/></Link>
      {manager && <Link href="/mode-simple?section=chantiers" aria-current={section === 'projects' ? 'page' : undefined}><Tr text={"Chantiers"}/></Link>}
      {manager&&<Link href="/gestion?tab=reception"><Tr text="Réception"/></Link>}
    </nav>
  </>;
}
