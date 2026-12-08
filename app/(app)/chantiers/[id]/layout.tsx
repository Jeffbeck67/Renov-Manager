import { ProjectTabs } from '@/components/ProjectTabs';
import { getProject } from '@/lib/data';
import { fmtDate, PROJECT_STATUS } from '@/lib/labels';

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, isManager } = await getProject(id);
  return (
    <>
      <div className="between"><h1>{project.name}</h1><span className="tag">{PROJECT_STATUS[project.status as keyof typeof PROJECT_STATUS]}</span></div>
      <p className="muted">{[project.client_name, project.address].filter(Boolean).join(' · ')} · du {fmtDate(project.start_date)} au {fmtDate(project.end_date)}</p>
      <ProjectTabs id={id} isManager={isManager} />
      {children}
    </>
  );
}
