import { cookies } from 'next/headers';

export const viewModeCookie = (userId: string) => 'renov-mode-' + userId;
export async function wantsSimpleMode(userId: string) {
  return (await cookies()).get(viewModeCookie(userId))?.value === 'simple';
}
