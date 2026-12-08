'use client';
export function Print({ back }: { back: string }) {
  return (
    <div className="no-print row">
      <a href={back}>← Retour</a>
      <button onClick={() => window.print()}>Imprimer / enregistrer en PDF</button>
    </div>
  );
}
