'use client';

import {Tr} from '@/components/Language';
import {useLocale} from '@/components/Language';
import { useEffect, useRef, useState } from 'react';

type Result = { readonly length: number; readonly isFinal: boolean; readonly [i: number]: { readonly transcript: string } };
type ResultEvent = { readonly resultIndex: number; readonly results: { readonly length: number; readonly [i: number]: Result } };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: ResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const constructor = () => (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;

export default function Dictation({ onText, onListeningChange, disabled, continuous=false }: {
  continuous?:boolean;
  onText: (text: string) => void; onListeningChange: (value: boolean) => void; disabled: boolean;
}) {
  const locale=useLocale();
  const recorder = useRef<Recognition | null>(null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [info, setInfo] = useState('');
  useEffect(() => {
    setSupported(Boolean(window.isSecureContext && constructor()));
    return () => {
      const current = recorder.current;
      if (current) {
        current.onresult = null; current.onerror = null; current.onend = null;
        current.abort(); recorder.current = null;
      }
    };
  }, []);
  const change = (value: boolean) => { setListening(value); onListeningChange(value); };
  function start() {
    if (recorder.current) return;
    const Recognition = constructor();
    if (!Recognition) return;
    const current = new Recognition();
    recorder.current = current;
    current.lang = locale==='ar'?'ar-SA':'fr-FR';
    current.continuous = continuous;
    current.interimResults = false;
    let hadText = false;
    let hadError = false;
    setInfo('Micro actif.');
    current.onresult = ({ resultIndex, results }) => {
      for (let i = resultIndex; i < results.length; i++) {
        const transcript = results[i].isFinal ? results[i][0]?.transcript.trim() : '';
        if (transcript) { hadText = true; onText(transcript); }
      }
    };
    current.onerror = ({ error }) => {
      hadError = true;
      if (error === 'not-allowed' || error === 'service-not-allowed') setInfo('Micro non autorisé. Autorisez-le dans le navigateur ou utilisez le micro du clavier.');
      else if (error === 'no-speech') setInfo('Aucune parole détectée. Réessayez ou utilisez le clavier.');
      else setInfo('Dictée indisponible. Vous pouvez écrire ou utiliser le micro de votre clavier.');
    };
    current.onend = () => {
      if (recorder.current !== current) return;
      recorder.current = null; change(false);
      if (!hadError) setInfo(hadText ? 'Texte ajouté. Relisez-le avant de lancer l’analyse.' : 'Aucun texte ajouté.');
    };
    try { current.start(); change(true); }
    catch {
      recorder.current = null;
      setInfo('Impossible de démarrer la dictée. Vous pouvez utiliser le micro du clavier.');
    }
  }

  return <div className="stack">
    {supported && <div>
      <button className="secondary" type="button" disabled={disabled && !listening} onClick={() => {
        if (listening) recorder.current?.stop();
        else start();
      }}><Tr text={listening?'Arrêter la dictée':locale==='ar'?'Dicter en arabe':'Dicter en français'}/></button>
    </div>}
    {supported === false && <small className="muted"><Tr text={"La dictée intégrée n’est pas disponible dans ce navigateur. Utilisez le micro du clavier de votre téléphone dans le champ ci-dessous, ou écrivez."}/></small>}
    {supported && <small className="muted"><Tr text={"Selon le navigateur, la voix peut être traitée par son service de dictée. Renov Manager ne reçoit que le texte."}/></small>}
    {info && <p role="status" className="muted"><Tr text={info}/></p>}
  </div>;
}
