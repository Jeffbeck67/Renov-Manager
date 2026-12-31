import type { Metadata, Viewport } from 'next';
import './globals.css';
import {cookies} from 'next/headers';
import {normalizeLocale} from '@/lib/i18n';
import {LocaleProvider,LanguageSwitch} from '@/components/Language';

export const metadata: Metadata = { title: 'Suivi de chantiers', description: 'Chantiers, tâches, photos, devis et réception' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale=normalizeLocale((await cookies()).get('rm_locale')?.value);
  return <html lang={locale} dir={locale==='ar'?'rtl':'ltr'}><body><LocaleProvider locale={locale}><LanguageSwitch/>{children}</LocaleProvider></body></html>;
}
