import test from 'node:test';
import assert from 'node:assert/strict';
import {isInvitationToken} from '../lib/invitation-token.ts';
test('valid UUID invitation token',()=>assert.equal(isInvitationToken('a77d34bc-56f2-4c12-8d29-8db6952ce235'),true));
for(const invalid of ['',null,undefined,123,'../connexion','https://example.com','a77d34bc-56f2-1c12-8d29-8db6952ce235','a77d34bc-56f2-4c12-7d29-8db6952ce235','a77d34bc-56f2-4c12-8d29-8db6952ce235?role=manager'])test('reject invitation token '+String(invalid),()=>assert.equal(isInvitationToken(invalid),false));
