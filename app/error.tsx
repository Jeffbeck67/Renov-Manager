'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="narrow"><h1>Une erreur est survenue</h1><button onClick={reset}>Réessayer</button></main>;
}
