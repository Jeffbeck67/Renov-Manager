import {Tr} from '@/components/Language';
import Link from 'next/link';
export default function NotFound() {
  return <main className="narrow"><h1><Tr text={"Page introuvable"}/></h1><Link href="/"><Tr text={"Retour à l’accueil"}/></Link></main>;
}
