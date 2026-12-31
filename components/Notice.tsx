import {Tr} from '@/components/Language';
export function Notice({ q }: { q: { erreur?: string; info?: string } }) {
  return (
    <>
      {q.erreur && <p className="notice error" role="alert"><Tr text={q.erreur}/></p>}
      {q.info && <p className="notice"><Tr text={q.info}/></p>}
    </>
  );
}
