'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const TripLinkService=require('../trip-link-service');

const oldId='0123456789abcdef0123456789abcdef';
const ownerId='00000000-0000-0000-0000-000000000001';
const tripId='10000000-0000-0000-0000-000000000001';
const trip=Object.freeze({id:tripId,public_id:oldId,status:'active',client_name:'Test Only'});
const zeroCrypto={getRandomValues(bytes){bytes.fill(17);return bytes;}};
const nextId='11111111111111111111111111111111';
function fakeDb(result={data:{id:tripId,public_id:nextId},error:null}) {
  const calls=[],filters=[];
  const chain={
    update(payload){calls.push(['update',payload]);return this;},
    eq(field,value){filters.push([field,value]);return this;},
    select(fields){calls.push(['select',fields]);return this;},
    maybeSingle(){return Promise.resolve(result);}
  };
  return {db:{from(table){calls.push(['from',table]);return chain;}},calls,filters};
}

test('rotation updates only the public id and checks owner, trip and old id',async()=>{
  const fixture=fakeDb();
  const answer=await TripLinkService.rotate(fixture.db,trip,ownerId,zeroCrypto);
  assert.equal(answer.public_id,nextId);
  assert.equal(answer.previous_public_id,oldId);
  assert.deepEqual(fixture.calls,[['from','trips'],['update',{public_id:nextId}],['select','id,public_id']]);
  assert.deepEqual(fixture.filters,[['id',tripId],['owner_id',ownerId],['public_id',oldId]]);
  assert.equal(trip.public_id,oldId,'Service must not modify caller data');
  assert.ok(Object.isFrozen(answer));
});

test('an old or already-rotated link cannot succeed silently',async()=>{
  const fixture=fakeDb({data:null,error:null});
  await assert.rejects(TripLinkService.rotate(fixture.db,trip,ownerId,zeroCrypto),/כבר שונה/);
});
test('rejected RLS or database update is reported as failure',async()=>{
  const fixture=fakeDb({data:null,error:{message:'Access denied'}});
  await assert.rejects(TripLinkService.rotate(fixture.db,trip,ownerId,zeroCrypto),/Access denied/);
});
test('draft links and unauthenticated requests cannot be rotated',async()=>{
  const fixture=fakeDb();
  await assert.rejects(TripLinkService.rotate(fixture.db,{...trip,status:'draft'},ownerId,zeroCrypto),/פורסמה/);
  await assert.rejects(TripLinkService.rotate(fixture.db,trip,'',zeroCrypto),/פורסמה/);
  assert.equal(fixture.calls.length,0);
});
test('safe cryptographic generation requires a browser crypto provider',()=>{
  assert.equal(TripLinkService.newToken(zeroCrypto),nextId);
  assert.throws(()=>TripLinkService.newToken(null),/בטוח/);
  assert.throws(()=>TripLinkService.newToken({}),/בטוח/);
});
test('a duplicate generated token never triggers a write',async()=>{
  const fixture=fakeDb();
  const equalCrypto={getRandomValues(bytes){for(let i=0;i<16;i++)bytes[i]=i%16;return bytes;}};
  // Use a synthetic previous token matching the generator output.
  const duplicate=TripLinkService.newToken(equalCrypto);
  await assert.rejects(TripLinkService.rotate(fixture.db,{...trip,public_id:duplicate},ownerId,equalCrypto),/לא נוצר/);
  assert.equal(fixture.calls.length,0);
});
