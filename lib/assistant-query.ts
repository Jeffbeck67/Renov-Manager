export type Source={title:string;body:string;href?:string};
export type Answer={summary:string;items:Source[];total:number;intent?:Intent};
export function fold(value:string){
 return value.normalize('NFKD').replace(/\p{M}|ـ/gu,'').toLowerCase()
  .replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const wordsToIgnore=new Set(fold('le les la t et un du des de une ou dans au aux a d l qui quoi quel quels quelles quelle sur pour me sont est y je mes mon ma mes ce que chercher recherche cherche montre moi trouve donne tous toutes afficher voir combien il reste من ما هو هي عن في هل كل ابحث عرض اين').split(' '));
export const terms=(value:string)=>[...new Set(fold(value).split(' ').filter(t=>t&&!wordsToIgnore.has(t)))];
export function excerpt(sources:Source[],query:string,limit=12){
 const tokens=terms(query).map(t=>t.length>4?t.replace(/s$/,''):t);
 const hits=[];
 for(const source of sources){
  const {title,body,href}=source;
  const head=fold(title),content=fold(body);
  const matches=tokens.filter(t=>head.includes(t)||content.includes(t));
  if(tokens.length&&!matches.length)continue;
  const score=matches.length*10+matches.filter(t=>head.includes(t)).length;
  const positions=matches.map(t=>content.indexOf(t)).filter(n=>n>=0);
  const start=Math.max(0,(positions.length?Math.min(...positions):0)-75);
  const text=(start?'… ':'')+body.slice(start,start+260)+(body.length>start+260?' …':'');
  hits.push({score,item:{title,body:text,href}});
 }
 hits.sort((a,b)=>b.score-a.score);
 return {total:hits.length,items:hits.slice(0,limit).map(x=>x.item)};
}
export type Intent='priority'|'blocked'|'workload'|'stock'|'supply'|'late'|'progress'|'today'|'tomorrow';
export function classify(input:string,previous?:Intent):Intent|undefined{
 const q=fold(input);
 if(place(q)||/garage|مراب|كراج|stock|inventaire|checklist|outillage|rangement|مخزون|مستودع|ادوات/.test(q))return 'stock';
 if(/bloqu|blocage|empech|dependan|frein|عوائق|عائق|عوايق|عقبات|متعطل|يعطل|عطل|معطل|توقف/.test(q))return 'blocked';
 if(/charge|artisan|equipe|qui fait|affect|heures|عامل|عمال|حرفي|عمل الفريق|ساعات|عبء|فريق/.test(q))return 'workload';
 if(/materi|fourni|manqu|command|livr|achet|approvi|besoin|مواد|شراء|لوازم|تسليم|ناقص/.test(q))return 'supply';
 if(/retard|depasse|متاخر|تاخير/.test(q))return 'late';
 if(/avanc|progress|termine|bilan|statut|etat|fini|تقدم|انجاز|انته|وضع|حالة/.test(q))return 'progress';
 if(/\bdemain\b|غدا/.test(q))return 'tomorrow';
 if(/aujourd hui|اليوم/.test(q))return 'today';
 if(/priorit|urgent|faire|commenc|maintenant|prochain|taches?|اولو|اهم|عاجل|مهام|ابدا|الان/.test(q))return 'priority';
 if(/^(et|aussi|و|ماذا)/.test(q))return previous;
}
export function place(q:string) {
 const garage=q.match(/(?:garage|المراب|مراب|الكراج|كراج)\s*(?:n |numero |رقم )?(1|2|3|un|deux|trois|الاول|الثاني|الثالث)(?= |$)/);
 if(garage)return 'garage'+(['un','الاول'].includes(garage[1])?'1':['deux','الثاني'].includes(garage[1])?'2':['trois','الثالث'].includes(garage[1])?'3':garage[1]);
 if(/hapsheim|habsheim|هابسهايم/.test(q))return 'hapsheim';
 if(/camion|fourgon|شاحن/.test(q))return 'truck';
 if(/protection|حماي/.test(q))return 'protection';
}
export function stockTerms(q:string){
 return terms(q.replace(/(?:garage|المراب|مراب|الكراج|كراج)\s*(?:n |numero |رقم )?(1|2|3|un|deux|trois|الاول|الثاني|الثالث)?/g,' '))
 .filter(t=>!(/^(camion|fourgon|stock|stockage|rue|hapsheim|habsheim|inventaire|materiel|chantier|sols?|protection|checklists?|manque|verifier|coches?|non|qu|il|ya|contient|dedans|مخزون|الشاحنة|شاحنة|المخزون|الحماية|هابسهايم|ماذا|المواد|ادوات|المستودع)$/.test(t)));
}
