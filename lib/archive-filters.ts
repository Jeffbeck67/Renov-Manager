function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').trim();
}

export function archiveYears(dates: (string | null | undefined)[]) {
  return [...new Set(dates.flatMap(date => {
    const year = date?.match(/^(\d{4})-\d{2}-\d{2}/)?.[1];
    return year ? [year] : [];
  }))].sort().reverse();
}

export function matchesArchive(record: { name: string; address: string | null; client: string | undefined; years: string[] }, query: string, year: string) {
  const searchable = normalize([record.name, record.address, record.client].filter(Boolean).join(' '));
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return (!year || record.years.includes(year)) && terms.every(term => searchable.includes(term));
}
