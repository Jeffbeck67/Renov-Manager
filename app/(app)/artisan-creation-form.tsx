'use client';
import {Tr} from '@/components/Language';
import Link from 'next/link';
import { useState } from 'react';
import { Submit } from '@/components/Submit';
import { collaboratorLimits } from '@/lib/artisan-creation';

export default function ArtisanCreationForm({ action }: { action: (form: FormData) => Promise<void> }) {
  const [invite, setInvite] = useState(false);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="table" value="create_artisan" />
      <label><Tr text={"Nom"}/><input name="name" required maxLength={collaboratorLimits.name} placeholder="Nom complet" /></label>
      <label>Adresse e-mail {invite ? '(obligatoire pour l’invitation)' : '(facultatif)'}
        <input type="email" name="email" required={invite} maxLength={collaboratorLimits.email} autoComplete="email" />
      </label>
      <label>Téléphone (facultatif)
        <input type="tel" name="phone" maxLength={collaboratorLimits.phone} autoComplete="tel" />
      </label>
      <label className="check">
        <input type="checkbox" name="invite" value="yes" checked={invite} onChange={(event) => setInvite(event.target.checked)}
          style={{ width: 18, minHeight: 0, height: 18 }} />
        Générer une invitation à l’application
      </label>
      {invite ? <>
        <label><Tr text={"Rôle"}/><select name="invite_role" defaultValue="artisan" required>
          <option value="artisan"><Tr text={"Artisan — ses interventions"}/></option>
          <option value="manager"><Tr text={"Manager — accès complet"}/></option>
        </select></label>
        <p className="muted"><Tr text={"Un lien personnel valable sept jours sera généré. Vous pourrez le partager après la création."}/></p>
      </> : <p className="muted"><Tr text={"Vous pourrez affecter des tâches à cette fiche sans créer de compte. Une invitation pourra être ajoutée plus tard."}/></p>}
      <div className="rm-form-actions"><Link href="/?view=artisans"><Tr text={"Annuler"}/></Link>
        <Submit className="rm-primary"><Tr text={invite ? 'Créer et générer l’invitation' : 'Créer la fiche'}/></Submit>
      </div>
    </form>
  );
}
