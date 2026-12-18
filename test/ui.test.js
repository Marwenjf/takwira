import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { once } from 'node:events';
import { openDatabase, initialize } from '../database.js';
import { buildServer } from '../server.js';

// Exercise module initialization, rendered markup and event handlers against
// the HTTP API. This minimal document stub does not test layout or native inputs.
test('guest → demo player → booking → cancellation → owner → admin',async t=>{
  const db=openDatabase(':memory:');
  await initialize(db,true);
  const server=buildServer(db,true).listen(0,'127.0.0.1');
  await once(server,'listening');
  const original=globalThis.fetch;
  const base='http://127.0.0.1:'+server.address().port;
  let cookie='';
  const nodes=new Map(), handlers={};
  const get=selector=>{
    if(!nodes.has(selector)) nodes.set(selector,{
      innerHTML:'',textContent:'',open:false,
      showModal(){ this.open=true; },close(){ this.open=false; },addEventListener(){}
    });
    return nodes.get(selector);
  };
  globalThis.document={querySelector:get,addEventListener(key,handler){handlers[key]=handler;}};
  globalThis.fetch=async(path,config)=>{
    const r=await original(base+path,{...config,headers:{...config.headers,cookie}});
    if(r.headers.has('set-cookie')) cookie=r.headers.get('set-cookie').split(';')[0];
    return r;
  };
  t.after(()=>{
    globalThis.fetch=original;
    delete globalThis.document;
    server.close();
    db.close();
  });
  async function click(action,id='') {
    const button={dataset:{action,id:String(id)}};
    handlers.click({target:{closest:()=>button}});
    for(let i=0;button.disabled && i<150;i++) await delay(10);
    assert.ok(!button.disabled);
    assert.equal(get('.error').textContent,'');
    assert.equal(get('#toast').textContent,'');
  }
  await import('../public/app.js');
  assert.match(get('main').innerHTML,/Délégation/);
  assert.match(get('#results').innerHTML,/Marsa Foot Club/);
  await click('reserve',1);
  assert.match(get('dialog').innerHTML,/Connexion/);
  await click('demo','player');
  assert.match(get('dialog').innerHTML,/Confirmer la réservation/);
  await click('book',1);
  assert.match(get('dialog').innerHTML,/Réservation confirmée/);
  assert.doesNotMatch(get('#results').innerHTML,/Marsa Foot Club/);
  await click('nav','bookings');
  assert.match(get('main').innerHTML,/Marsa Foot Club/);
  await click('cancel',1);
  await click('confirm-cancel',1);
  assert.match(get('main').innerHTML,/Annulé/);
  await click('logout');
  await click('demo','owner');
  assert.match(get('main').innerHTML,/Modifier/);
  await click('edit',1);
  assert.match(get('dialog').innerHTML,/Latitude/);
  await click('close');
  await click('logout');
  await click('demo','admin');
  await click('nav','users');
  assert.match(get('main').innerHTML,/Suspendre/);
});
