type ArtisanProfile = { name: string; email: string | null; phone: string | null };
type Creation =
  | { kind: 'profile'; profile: ArtisanProfile }
  | { kind: 'invite'; profile: ArtisanProfile & { email: string }; role: 'artisan' | 'manager' }
  | { kind: 'invalid'; error: string };

export const collaboratorLimits = { name: 200, email: 254, phone: 100 } as const;

export function parseArtisanCreation(form: FormData): Creation {
  const name = form.get('name');
  const email = form.get('email');
  const phone = form.get('phone');
  const invite = form.get('invite');
  if (typeof name !== 'string' || !name.trim() || name.trim().length > collaboratorLimits.name) {
    return { kind: 'invalid', error: 'Saisissez un nom valide (200 caractères maximum).' };
  }
  if (email !== null && typeof email !== 'string') {
    return { kind: 'invalid', error: 'Saisissez une adresse e-mail valide.' };
  }
  const normalizedEmail = email?.trim() || null;
  if (normalizedEmail && (normalizedEmail.length > collaboratorLimits.email || !/^[^\s@]+@[^\s@]+$/.test(normalizedEmail))) {
    return { kind: 'invalid', error: 'Saisissez une adresse e-mail valide.' };
  }
  if (phone !== null && (typeof phone !== 'string' || phone.trim().length > collaboratorLimits.phone)) {
    return { kind: 'invalid', error: 'Saisissez un numéro de téléphone valide (100 caractères maximum).' };
  }
  const profile = { name: name.trim(), email: normalizedEmail, phone: phone?.trim() || null };
  if (invite === null) return { kind: 'profile', profile };
  if (invite !== 'yes') return { kind: 'invalid', error: 'Choix d’invitation invalide.' };
  if (!normalizedEmail) return { kind: 'invalid', error: 'Une adresse e-mail est nécessaire pour inviter ce collaborateur.' };
  const role = form.get('invite_role');
  return role === 'artisan' || role === 'manager'
    ? { kind: 'invite', profile: { ...profile, email: normalizedEmail }, role }
    : { kind: 'invalid', error: 'Choisissez le rôle du collaborateur à inviter.' };
}
