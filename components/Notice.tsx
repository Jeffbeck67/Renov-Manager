export function Notice({ q }: { q: { erreur?: string; info?: string } }) {
  return (
    <>
      {q.erreur && <p className="notice error" role="alert">{q.erreur}</p>}
      {q.info && <p className="notice">{q.info}</p>}
    </>
  );
}
