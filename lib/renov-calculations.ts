export function workDays(start:string,end:string):number|null {
 const parse=(s:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n:NaN;};
 const a=parse(start),b=parse(end);if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)return null;
 const n=Math.floor((b-a)/86400000)+1;let count=Math.floor(n/7)*5;
 for(let i=0;i<n%7;i++){const d=new Date(a+i*86400000).getUTCDay();if(d!==0&&d!==6)count++;}return count;
}
export function supplyQuantity(quantity:number,coefficient:number,roundUp:boolean):number {
 const v=quantity*coefficient;const scale=roundUp?1:1000;
 const scaled=v*scale;const nearest=Math.round(scaled);
 return (Math.abs(scaled-nearest)<=Number.EPSILON*Math.max(1,Math.abs(scaled))*4?nearest:Math.ceil(scaled))/scale;
}
export function lineCents(quantity:number,price:number):number {
 // Quantity and price have at most 3 and 2 decimal places respectively.
 const q=BigInt(Math.round(quantity*1000)),p=BigInt(Math.round(price*100));
 return Number((q*p+500n)/1000n);
}
export function quoteTotals(rows:readonly {quantity:number;price:number;vat:number}[]){
 return rows.reduce((s,r)=>{const ht=lineCents(r.quantity,r.price);const vat=Number((BigInt(ht)*BigInt(Math.round(r.vat*100))+5000n)/10000n);return {ht:s.ht+ht,vat:s.vat+vat};},{ht:0,vat:0});
}
