import { notFound } from 'next/navigation';
import { requireCompany } from './auth';

export async function getProject(id: string) {
  const session = await requireCompany();
  const { data: project } = await session.supabase.from('projects').select('*').eq('id', id).maybeSingle();
  if (!project) notFound();
  return { ...session, project };
}

type Client = Awaited<ReturnType<typeof requireCompany>>['supabase'];

export async function getMembers(supabase: Client, companyId: string) {
  const { data } = await supabase.from('profiles').select('id, full_name, email, role').eq('company_id', companyId).order('full_name');
  return (data ?? []).map((m) => ({ ...m, name: (m.full_name || m.email) as string }));
}

export async function signedUrls(supabase: Client, paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const { data } = await supabase.storage.from('chantier').createSignedUrls(paths, 3600);
  return new Map((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}
