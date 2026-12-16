import test from 'node:test';
import assert from 'node:assert/strict';
import {labourPresets} from '../lib/labour-presets.ts';
test('agreed labour duration choices',()=>assert.deepEqual(labourPresets.map(([v])=>Number(v)),[2,4,8,16,24,40,80,120,160,240]));
test('labour duration choices unique and increasing',()=>assert.ok(labourPresets.every(([v],i)=>i===0||Number(v)>Number(labourPresets[i-1][0]))));
