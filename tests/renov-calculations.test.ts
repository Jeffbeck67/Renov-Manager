import test from 'node:test';
import assert from 'node:assert/strict';
import {workDays,supplyQuantity} from '../lib/renov-calculations.ts';
for(const [a,b,n] of [
 ['2030-01-04','2030-01-07',2],['2030-01-05','2030-01-06',0],['2030-01-07','2030-01-07',1],['2030-01-07','2030-01-13',5],['2024-02-29','2024-03-01',2],['2025-12-31','2026-01-02',3],['2026-02-30','2026-03-03',null],['2026-03-03','2026-03-01',null],['','2026-03-01',null],['invalid','invalid',null]
] as const)test('workDays '+a+' → '+b,()=>assert.equal(workDays(a,b),n));
for(const [q,c,up,n] of [[60,1.1,false,66],[3,.1,true,1],[10,.1,true,1],[100,.2,false,20],[.001,.001,false,.001],[0,1.1,true,0],[100,1.05,false,105],[3,1.1,true,4]] as const)test('supply '+[q,c,up].join('/'),()=>assert.equal(supplyQuantity(q,c,up),n));
