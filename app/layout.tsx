import type { Metadata, Viewport } from 'next';
import './globals.css';
import {cookies} from 'next/headers';
import {Tr} from '@/components/Language';
import {normalizeLocale} from '@/lib/i18n';
import {LocaleProvider,LanguageSwitch} from '@/components/Language';

export const metadata: Metadata = { title: 'Suivi de chantiers', description: 'Chantiers, tâches, photos, devis et réception' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale=normalizeLocale((await cookies()).get('rm_locale')?.value);
  return <html lang={locale} dir={locale==='ar'?'rtl':'ltr'}><body><LocaleProvider locale={locale}><LanguageSwitch/>{process.env.VERCEL_ENV==='preview'&&<aside className="notice" style={{textAlign:'center',margin:0}}><Tr text="Version de test · Vos chantiers réels sont sur le site de production."/> <a href="https://renovmanager.vercel.app/?view=projects"><Tr text="Retrouver mes chantiers"/></a></aside>}{children}</LocaleProvider></body></html>;
}
