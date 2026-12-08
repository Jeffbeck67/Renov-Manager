import Link from 'next/link';
export default function NotFound() {
  return <main className="narrow"><h1>Page introuvable</h1><Link href="/">Retour à l’accueil</Link></main>;
}
