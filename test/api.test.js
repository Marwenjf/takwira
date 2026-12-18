import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { buildServer } from '../server.js';
import { openDatabase, initialize } from '../database.js';
import { nowTunis } from '../availability.js';

const day=new Date(Date.parse(nowTunis().day)+86400000).toISOString().slice(0,10);
const slot={day,start:1080,duration:60};
const near={...slot,area:'La Marsa',radius:10};
const player={name:'Test',role:'player',password:'test-phase-123',email:'t@example.test'};
const pitch={name:'Stade',area:'Douz',lat:33.45,lon:9.02,address:'Centre',size:5,price:65,opens:480,closes:1320,photo:'sea'};

async function setup(t,demo=true) {
  const db=openDatabase(':memory:');
  await initialize(db,demo,'root@example.test','admin-test-only');
  const server=buildServer(db,demo).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{ server.close(); db.close(); });
  const base='http://127.0.0.1:'+server.address().port;
  const client=()=>{
    let cookie='';
    return async(action,body={},status=200)=>{
      const response=await fetch(base+'/api/'+action,{method:'POST',body:JSON.stringify(body),
        headers:{'Content-Type':'application/json',cookie}});
      const data=await response.json();
      if(response.headers.has('set-cookie')) cookie=response.headers.get('set-cookie').split(';')[0];
      if(status===null) return response.status;
      assert.equal(response.status,status,action+': '+JSON.stringify(data));
      return data;
    };
  };
  async function as(role) {
    const fn=client();
    await fn('demo',{role});
    return fn;
  }
  return {db,base,client,as};
}

test('asset delivery, origin restrictions and private files',async t=>{
  const {base}=await setup(t);
  for(const name of ['','app.js','ui.js','app.css','logo.svg','hero.webp','app.webmanifest','icon.png'])
    assert.equal((await fetch(base+'/'+name)).status,200);
  assert.equal((await fetch(base+'/database.js')).status,404);
  assert.equal((await fetch(base+'/api/init',{method:'POST',headers:{origin:'https://example.test','Content-Type':'application/json'},body:'{}'})).status,403);
});
test('distance order, radius, GPS and time validation',async t=>{
  const call=(await setup(t)).client();
  const list=await call('search',near);
  assert.deepEqual(list.map(p=>p.id),[1,2,3,4]);
  assert.equal((await call('search',{...near,radius:3})).length,2);
  assert.equal((await call('search',{...near,gps:{lat:35.839,lon:10.638}}))[0].id,6);
  assert.equal((await call('search',{...near,start:360})).length,0);
  for(const data of [{day:'2021-01-01'},{start:1350,duration:120},{start:1090},{duration:15},{gps:{lat:500,lon:0}},{day:'invalid'}])
    await call('search',{...near,...data},400);
});
test('simultaneous requests, partial overlap, adjacent slots and cancellation',async t=>{
  const {as,client}=await setup(t);
  const a=await as('player'), b=client();
  await b('register',player);
  const book={...slot,id:1,total:80};
  await client()('book',book,401);
  await b('book',{...book,total:0},409);
  const statuses=await Promise.all([a('book',book,null),b('book',book,null)]);
  assert.deepEqual(statuses.toSorted(),[200,409]);
  const [winner,loser]=statuses[0]===200?[a,b]:[b,a];
  await loser('book',{...book,start:1050},409);
  await winner('book',{...book,id:2,total:90},409);
  assert.equal((await a('search',{...near,start:1110})).some(p=>p.id===1),false);
  await loser('book',{...book,start:1140});
  const [{id}]=await winner('bookings');
  await loser('cancel',{id},403);
  await winner('cancel',{id});
  await loser('book',book);
  assert.equal((await loser('bookings')).length,2);
});
test('owner and admin boundaries, moderation, custom area and maintenance',async t=>{
  const {as,client}=await setup(t);
  const owner=client(), other=await as('owner'), admin=await as('admin'), user=await as('player');
  const info=await owner('register',{...player,role:'owner'});
  await owner('save',pitch);
  const [p]=await owner('pitches');
  const target={id:p.id,on:true};
  await user('save',pitch,403);
  await owner('users',{},403);
  await owner('approve',target,403);
  await other('save',{...pitch,id:p.id},403);
  await other('visibility',target,403);
  await other('block',{...slot,id:p.id},403);
  assert(!(await user('init')).areas.includes('Douz'));
  await admin('approve',target);
  const local={...near,area:'Douz'};
  assert.equal((await user('search',local)).length,1);
  await owner('block',{...slot,id:p.id});
  assert.equal((await user('search',local)).length,0);
  const [block]=await owner('bookings');
  await other('cancel',{id:block.id},403);
  await owner('cancel',{id:block.id});
  await user('book',{...slot,id:p.id,total:65});
  await owner('save',{...pitch,id:p.id,closes:1080},409);
  await owner('save',{...pitch,id:p.id,price:90});
  assert.equal((await user('bookings'))[0].total,65);
  await admin('access',{id:info.me.id,on:false});
  await owner('pitches',{},401);
  assert(!(await user('init')).areas.includes('Douz'));
});
test('real mode excludes demo sessions, protects admin and authenticates users',async t=>{
  const {client,db}=await setup(t,false);
  const call=client();
  assert.equal((await call('init')).demo,false);
  await call('demo',{role:'admin'},401);
  await call('register',{...player,role:'admin'},400);
  await call('register',player);
  assert.notEqual(db.prepare('SELECT password FROM users WHERE email=?').get(player.email).password,player.password);
  await call('logout');
  await call('bookings',{},401);
  await call('login',{...player,password:'wrong-password'},401);
  assert.equal((await call('login',player)).me.role,'player');
  await call('users',{},403);
  await call('login',{email:'root@example.test',password:'admin-test-only'});
  await call('access',{id:1,on:false},400);
  assert.equal((await call('users')).length,2);
});
test('favorites are private and can be removed',async t=>{
  const {as,client}=await setup(t);
  const user=await as('player');
  await user('favorite',{id:1,on:true});
  assert.equal((await user('search',near))[0].favorite,1);
  assert.equal((await client()('search',near))[0].favorite,0);
  await user('favorite',{id:1,on:false});
  assert.equal((await user('search',near))[0].favorite,0);
});
