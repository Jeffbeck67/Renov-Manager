'use client';
import {Tr} from '@/components/Language';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="narrow"><h1><Tr text={"Une erreur est survenue"}/></h1><button onClick={reset}><Tr text={"Réessayer"}/></button></main>;
}
