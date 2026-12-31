'use client';
import {createContext,useContext} from 'react';
import {translate,translateCatalog,type Locale} from '@/lib/i18n';
const LanguageContext=createContext<Locale>('fr');
export function LocaleProvider({locale,children}:{locale:Locale;children:React.ReactNode}){return <LanguageContext.Provider value={locale}>{children}</LanguageContext.Provider>;}
export function useLocale(){return useContext(LanguageContext);}
export function useTranslate(){const locale=useLocale();return (text:string)=>translate(locale,text);}
export function Tr({text}:{text:string|null|undefined}){const t=useTranslate();return text==null?null:t(text);}
export function LanguageSwitch(){const locale=useLocale();return <div className="rm-language no-print" dir="ltr"><label htmlFor="rm-language-select"><span className="rm-language-label">Langue / اللغة</span><select id="rm-language-select" aria-label="Langue / اللغة" value={locale} onChange={e=>{document.cookie='rm_locale='+e.target.value+'; Path=/; Max-Age=31536000; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');location.reload();}}><option value="fr">Français</option><option value="ar">العربية</option></select></label></div>;}

export function CatalogText({text}:{text:string|null|undefined}){const locale=useLocale();return text==null?null:translateCatalog(locale,text);}
