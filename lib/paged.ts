type Problem={message:string;code?:string};
type Result<T>={data:T[]|null; error:Problem|null};
type Reader<T>={range:(start:number,end:number)=>PromiseLike<Result<T>>};

// The caller supplies a stable order ending in a unique column or primary key.
export async function allRows<T>(query:Reader<T>):Promise<Result<T>> {
  return collectPages((start,size)=>query.range(start,start+size-1),400);
}
export async function collectPages<T>(read:(start:number,size:number)=>PromiseLike<Result<T>>,size=100):Promise<Result<T>> {
  const rows:T[]=[];
  for(let offset=0;offset<100000;offset+=size) {
    const {data,error}=await read(offset,size);
    if(error || !data)return {data:null,error:error??{message:'Lecture incomplète.'}};
    rows.push(...data);
    if(data.length<size)return {data:rows,error:null};
  }
  return {data:null,error:{message:'Volume trop important. Réduisez la sélection.'}};
}

// Limit the size of PostgREST filter URLs, including for multi-year workspaces.
export async function inBatches<T>(ids:string[],fetch:(part:string[])=>Promise<Result<T>>):Promise<Result<T>> {
  const rows:T[]=[];
  const unique=[...new Set(ids)];
  for(let i=0;i<unique.length;i+=75){
    const {data,error}=await fetch(unique.slice(i,i+75));
    if(!data||error)return {data:null,error:error??{message:'Lecture incomplète.'}};
    rows.push(...data);
  }
  return {data:rows,error:null};
}
