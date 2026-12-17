// Civil time is intentional: the planning is displayed in France time on
// every device, without converting to the browser or server's time zone.
const minute = 60_000;
export const maxTaskMinutes = 30 * 24 * 60;
const startOfRange = Date.UTC(2000, 0, 1);
const endOfRange = Date.UTC(2100, 0, 1);

function localMinute(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return NaN;
  const parsed = Date.parse(value + ':00Z');
  if (parsed < startOfRange || parsed >= endOfRange || !Number.isFinite(parsed)) return NaN;
  return asInput(parsed) === value ? parsed : NaN;
}

function asInput(value: number) {
  return new Date(value).toISOString().slice(0, 16);
}

export function taskPlan(start: string, mode: string, duration: string, end: string) {
  if (mode !== 'duration' && mode !== 'end') return null;
  const entered = mode === 'duration' ? duration : end;
  if (!start && !entered) return { start: null, end: null, minutes: null };
  const from = localMinute(start);
  const to = mode === 'duration'
    ? (/^\d+$/.test(duration) ? from + Number(duration) * minute : NaN)
    : localMinute(end);
  const minutes = (to - from) / minute;
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > maxTaskMinutes || to >= endOfRange) return null;
  return { start, end: asInput(to), minutes };
}

export function displayTaskTime(value: string) {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
    .format(new Date(value.slice(0, 16) + ':00Z'));
}

export function displayTaskDuration(minutes: number) {
  const hours = Math.floor(minutes / 60), remainder = minutes % 60;
  return hours ? `${hours} h${remainder ? ` ${remainder} min` : ''}` : `${remainder} min`;
}
