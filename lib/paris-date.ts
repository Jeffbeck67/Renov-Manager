const parisDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/Paris', year:'numeric', month:'2-digit', day:'2-digit',
});

/** Civil day for planning and date-only fields. Keep timestamps in UTC. */
export function parisDate(instant=new Date()):string {
  return parisDay.format(instant);
}
