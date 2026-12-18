import {icon,esc,logo,roles,time,date,options,times,durations,sizes,mapLink,button,empty} from './ui.js';

const $=s=>document.querySelector(s);
const main=$('main'), modal=$('dialog');
let state, page, query, pitches=[], bookings=[], users=[], pending, timer, revision=0;
let filters={size:0,max:0,order:'distance'};
const player=()=>!state.me || state.me.role==='player';
const admin=()=>state.me?.role==='admin';
const pages=()=>player()?{search:'Explorer',bookings:'Mes réservations',favorites:'Favoris'}:
  {pitches:admin()?'Terrains':'Mes terrains',bookings:'Réservations',...(admin()?{users:'Utilisateurs'}:{})};

async function api(action,body={}) {
  const response=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok) throw Object.assign(new Error(data.error),{status:response.status});
  return data;
}
function notify(msg) {
  const t=$('#toast');
  clearTimeout(timer);
  t.textContent=msg;
  t.hidden=false;
  timer=setTimeout(()=>t.hidden=true,3800);
}
function show(title,html) {
  modal.innerHTML=`<div class="row"><h2 id="dialogTitle">${esc(title)}</h2>
    <button type="button" class="round" aria-label="Fermer" data-action="close">${icon('close')}</button></div>
    <div class="stack">${html}</div><div class="error" role="alert"></div>`;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
function header() {
  const me=state.me;
  $('header').innerHTML=`<div class="wrap top">
    ${button('home',logo,'brand')}
    <nav>${Object.entries(pages()).map(([k,v])=>button('nav',v,k===page?'current':'',k)).join('')}</nav>
    <div class="actions">${me?button('profile',icon('user')+esc(me.name),'account'):
      button('login','Connexion','link')+button('register','Inscription','primary')}</div></div>`;
}
function homeQuery() {
  const {now,me,areas,demo}=state;
  return {area:areas.includes(me?.home)?me.home:demo?'La Marsa':'',radius:10,
    day:now.minutes<1080?now.day:new Date(Date.parse(now.day)+86400000).toISOString().slice(0,10),
    start:1080,duration:60,gps:null};
}
function areaOptions(current,any='Toute la Tunisie') {
  return options([['',any],...state.areas.map(a=>[a,a])],current);
}
const dateInput=value=>`<input type="date" name="day" required min="${state.now.day}" max="${state.now.maxDay}" value="${value}">`;
const searchField=(key,label,control)=>`<div class="field">${icon(key)}<label>${label}${control}</label></div>`;
function explorer() {
  main.innerHTML=`<section class="hero"><div class="wrap">
    <h1>Ton prochain match<br><em>commence ici.</em></h1>
    <p>Trouve et réserve un terrain de foot près de chez toi.</p>
    </div></section>
    <div class="wrap">
    <form id="search" class="searchbar">
      ${searchField('pin','Délégation',`<select name="area">${query.gps?'<option value="@gps" selected>Ma position</option>':''}${areaOptions(query.gps?null:query.area)}</select>`)}
      <button type="button" data-action="gps" class="round gps" title="Utiliser ma position" aria-label="Utiliser ma position">${icon('gps')}</button>
      ${searchField('calendar','Date',dateInput(query.day))}
      ${searchField('time','Heure',`<select name="start">${times(query.start,0,1440-query.duration)}</select>`)}
      ${searchField('duration','Durée',`<select name="duration">${durations(query.duration)}</select>`)}
      <button class="primary">${icon('search')}Rechercher</button>
    </form>
    <section id="results"></section></div>`;
}
function results() {
  const list=pitches.filter(p=>(page!=='favorites'||p.favorite) && (!filters.size||p.size===filters.size) &&
    (!filters.max||p.total<=filters.max));
  if(filters.order==='price') list.sort((a,b)=>a.total-b.total);
  const near=query.area||query.gps;
  $('#results').innerHTML=`<div class="row resultTitle"><div><h2>${page==='favorites'?'Favoris disponibles':'Terrains disponibles'} <span class="count">${list.length}</span></h2>
    <p>${near?'À '+query.radius+' km ou moins · ':''}${date(query.day)} · ${time(query.start)} – ${time(query.start+query.duration)}</p></div>
    ${button('filters',icon('filter')+'Filtres'+(filters.size||filters.max||query.radius!==10||filters.order!=='distance'?' •':''),'outline')}</div>
    <div class="grid">${list.map(p=>`<article>
      <div class="photo"><img src="/${p.photo}.webp" alt="">
      <span class="badge">${icon('pitch')} ${p.size} × ${p.size}</span>
      <button data-action="favorite" data-id="${p.id}" aria-label="Favori ${esc(p.name)}" aria-pressed="${!!p.favorite}" class="round heart">${icon('heart')}</button></div>
      <div class="details"><h3>${esc(p.name)}</h3>
      <p>${icon('pin')}${esc(p.area)}${near?' · '+p.distance.toFixed(1).replace('.',',')+' km':''}</p>
      <div class="row price"><div><strong>${p.total} DT</strong> <small>/ ${query.duration} min</small></div>
      ${button('reserve','Réserver'+icon('arrow'),'soft',p.id)}</div></div></article>`).join('')}</div>
    ${list.length?'':empty(page==='favorites'?'Aucun favori disponible sur ce créneau':'Aucun terrain disponible','Essaie une autre date ou élargis la recherche.<br>'+button('reset','Voir tous les terrains','link'))}
    <p class="note">${state.demo?'Démo locale · Terrains et réservations fictifs. ':''}Photos d’illustration. ${near?'Distances à vol d’oiseau '+(query.gps?'depuis ta position.':'depuis un centre approximatif.') :''}</p>`;
}
function filterForm() {
  show('Filtres',`<form id="filters" class="stack">
    <label>Rayon de recherche<select name="radius">${options([3,5,10,20,50].map(n=>[n,n+' km']),query.radius)}</select></label>
    <label>Format<select name="size">${options([[0,'Tous les formats'],...sizes],filters.size)}</select></label>
    <label>Prix maximum en DT<input type="number" min="1" name="max" placeholder="Sans limite" value="${filters.max||''}"></label>
    <label>Trier par<select name="order">${options([['distance','Proximité'],['price','Prix croissant']],filters.order)}</select></label>
    <button class="primary">Appliquer</button></form>`);
}
function auth(register=false) {
  const mode=register?'register':'login';
  show(register?'Créer un compte':'Connexion',`<div class="authBrand">${logo}</div>
    <form class="stack" id="${mode}">
    ${register?`<label>Je suis<select name="role"><option value="player">Joueur</option><option value="owner">Propriétaire de terrain</option></select></label>
    <label>Nom<input required name="name" maxlength="60" autocomplete="name"></label>
    <label>Délégation de résidence<select name="home">${areaOptions(query.area,'Non précisée')}</select></label>`:''}
    <label>Adresse e-mail<input required name="email" type="email" autocomplete="email"></label>
    <label>Mot de passe<input required name="password" type="password" minlength="8" maxlength="128" placeholder="8 caractères minimum" autocomplete="${register?'new':'current'}-password"></label>
    ${register?'<label>Confirmer le mot de passe<input type="password" name="confirm" required autocomplete="new-password"></label>':''}
    <button class="primary">${register?'Inscription':'Connexion'}</button></form>
    ${button(register?'login':'register',register?'Déjà inscrit ? Connexion':'Créer un compte','link')}
    ${state.demo?`<div class="demo"><small>Accès démo en un clic</small><div class="actions">${['player','owner','admin'].map(r=>button('demo',roles[r],'soft',r)).join('')}</div></div>`:''}`);
}
function reservation(p) {
  show('Confirmer la réservation',`<img class="cover" src="/${p.photo}.webp" alt="">
    <h3>${esc(p.name)} · ${p.size} × ${p.size}</h3>${mapLink(p)}
    <p>${icon('calendar')}${date(query.day)}</p>
    <p>${icon('time')}${time(query.start)} – ${time(query.start+query.duration)} · Heure de Tunis</p>
    <div class="row price">À payer sur place <strong>${p.total} DT</strong></div>
    ${button('book','Confirmer','primary',p.id)}`);
}
function manage() {
  const content=pitches.map(p=>`<article class="details stack">
    <div class="row"><h3>${esc(p.name)}</h3><span class="status">${!p.active?'Suspendu':!p.approved?'À valider':p.visible?'En ligne':'Masqué'}</span></div>
    ${mapLink(p)}<p>${p.size} × ${p.size} · ${p.price} DT/h · ${time(p.opens)} – ${time(p.closes)}</p>
    ${admin()?`<p>Propriétaire · ${esc(p.manager)}</p>${button('approve',p.approved?'Retirer la validation':'Valider','soft',p.id)}`:
    `<div class="actions">${button('edit','Modifier','soft',p.id)}${button('block','Bloquer','outline',p.id)}
    ${button('visibility',p.visible?'Masquer':'Afficher','link',p.id)}</div>`}</article>`).join('');
  return `<div class="grid">${content}</div>${content?'':empty('Aucun terrain',admin()?'Les terrains soumis apparaîtront ici.':'Ajoute ton premier terrain pour le soumettre à validation.')}`;
}
function pitchForm(p={}) {
  show(p.id?'Modifier le terrain':'Ajouter un terrain',`<form class="stack" id="save" data-id="${p.id||''}">
    <label>Nom du terrain<input name="name" required maxlength="60" value="${esc(p.name)}"></label>
    <label>Délégation<input name="area" list="areas" required maxlength="60" value="${esc(p.area)}"></label>
    <datalist id="areas">${areaOptions('')}</datalist>
    <label>Adresse<input name="address" required maxlength="180" value="${esc(p.address)}"></label>
    <div class="pair"><label>Latitude<input type="number" step="any" name="lat" required min="-90" max="90" value="${p.lat??''}"></label>
    <label>Longitude<input type="number" step="any" name="lon" required min="-180" max="180" value="${p.lon??''}"></label></div>
    ${button('locate','Utiliser ma position GPS','link')}
    <div class="pair"><label>Format<select name="size">${options(sizes,p.size)}</select></label>
    <label>DT / heure<input required type="number" min="1" max="10000" name="price" value="${p.price??80}"></label></div>
    <div class="pair"><label>Ouverture<select name="opens">${times(p.opens??480)}</select></label>
    <label>Fermeture<select name="closes">${times(p.closes??1380,60,1440)}</select></label></div>
    <label>Illustration<select name="photo">${options([['sea','Bord de mer'],['night','Nocturne'],['sunset','Coucher de soleil']],p.photo)}</select></label>
    <small>Horaires quotidiens. Création et modification du nom, du format ou du lieu soumises à validation.</small>
    <button class="primary">Enregistrer</button></form>`);
}
function schedule() {
  function entry(b,upcoming) {
    const block=!b.player;
    return `<article class="details stack">
      <div class="row"><h3>${esc(b.name)}</h3><span class="status">${b.canceled?'Annulé':block?'Bloqué':upcoming?'Confirmé':'Passé'}</span></div>
      <p>${icon('calendar')}${date(b.day)} · ${time(b.start)} – ${time(b.end)}</p>
      ${mapLink(b)}${block?'':`<strong>${b.total} DT · Réservation n° ${b.id}</strong>${player()?'':`<small>${esc(b.customer)} · ${esc(b.contact)}</small>`}`}
      ${upcoming?button('cancel',block?'Libérer':'Annuler','outline',b.id):''}</article>`;
  }
  const future=[],history=[];
  for(const b of bookings) {
    const upcoming=!b.canceled && (b.day>state.now.day || (b.day===state.now.day && b.start>state.now.minutes));
    (upcoming?future:history).push(entry(b,upcoming));
  }
  return `<div class="grid">${future.join('')}</div>${future.length?'':empty('Aucun créneau à venir',player()?button('home','Trouver un terrain','soft'):'')}
    ${history.length?`<h2>Historique</h2><div class="grid">${history.reverse().join('')}</div>`:''}`;
}
function userList() {
  return `<div class="grid">${users.map(u=>`<article class="details stack">
    <div class="row"><h3>${esc(u.name)}</h3><span class="status">${roles[u.role]}</span></div>
    <p>${esc(u.email)}</p>${u.role==='admin'?'':button('access',u.active?'Suspendre':'Réactiver','outline',u.id)}</article>`).join('')}</div>`;
}

async function render(next=page) {
  const version=++revision;
  const explore=next==='search'||next==='favorites';
  const data=await api(explore?'search':next,explore?query:{});
  if(version!==revision) return;
  page=next;
  header();
  if(explore) {
    pitches=data;
    explorer();
    results();
  } else {
    if(next==='pitches') pitches=data;
    if(next==='bookings') bookings=data;
    if(next==='users') users=data;
    main.innerHTML=`<section class="wrap dashboard">
      <div class="row"><h2>${pages()[page]}</h2>${page==='pitches'&&!admin()?button('edit',icon('plus')+'Ajouter','primary'):''}</div>
      ${page==='pitches'?manage():page==='bookings'?schedule():userList()}
      ${state.demo?'<p class="note">Mode démo · Données fictives</p>':''}</section>`;
  }
}
async function signedIn(info) {
  state=info;
  modal.close();
  const resume=player()?pending:null;
  pending=null;
  if(!resume) query=homeQuery();
  filters={size:0,max:0,order:'distance'};
  await render(Object.keys(pages())[0]);
  if(resume) await act(resume.action,resume.id);
}
function locationFix() {
  return new Promise((resolve,reject)=>{
    const fail=()=>reject(Error('Position non disponible. Autorise le GPS en HTTPS ou saisis le lieu manuellement.'));
    if(!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(pos=>resolve({lat:pos.coords.latitude,lon:pos.coords.longitude}),fail,{timeout:10000});
  });
}
function readSearch() {
  const data=Object.fromEntries(new FormData($('#search')));
  return {...query,area:data.area==='@gps'?'':data.area,gps:data.area==='@gps'?query.gps:null,
    day:data.day,start:+data.start,duration:+data.duration};
}
async function search(next) {
  const old=query;
  query=next;
  try { await render(); } catch(err) { query=old; throw err; }
}
async function act(action,key) {
  const id=Number(key);
  const p=pitches.find(p=>p.id===id);
  if(!state.me && (action==='favorite'||action==='reserve'||(action==='nav' && key!=='search'))) {
    pending={action,id:key};
    return auth();
  }
  switch(action) {
    case 'close': pending=null; return modal.close();
    case 'home': return render(Object.keys(pages())[0]);
    case 'nav': modal.close(); return render(key);
    case 'register': case 'login': return auth(action==='register');
    case 'demo': return signedIn(await api('demo',{role:key}));
    case 'logout': pending=null; return signedIn(await api('logout'));
    case 'profile':
      return show(state.me.name,`<p>${roles[state.me.role]} · ${esc(state.me.email)}</p>
        ${player()?`<form id="home" class="stack"><label>Délégation de résidence<select name="home">${areaOptions(state.me.home,'Non précisée')}</select></label><button class="primary">Enregistrer</button></form>`:''}
        ${button('logout','Déconnexion','outline')}`);
    case 'gps': {
      const next=readSearch();
      next.gps=await locationFix();
      next.area='';
      return search(next);
    }
    case 'filters': return filterForm();
    case 'reset':
      filters={size:0,max:0,order:'distance'};
      query={...homeQuery(),area:''};
      return render('search');
    case 'favorite':
      if(!p) throw Error('Ce terrain est indisponible.');
      await api('favorite',{id,on:!p.favorite});
      p.favorite=!p.favorite;
      return results();
    case 'reserve':
      if(!p) throw Error('Ce créneau est devenu indisponible.');
      return reservation(p);
    case 'book': {
      let receipt;
      try {
        receipt=await api('book',{id,day:query.day,start:query.start,duration:query.duration,total:p.total});
      } catch(err) {
        if(err.status===409) {
          modal.close();
          await render();
        }
        throw err;
      }
      pitches=pitches.filter(item=>item.id!==id);
      results();
      return show('Réservation confirmée',`<h3>${esc(p.name)}</h3><p>${date(query.day)} · ${time(query.start)} – ${time(query.start+query.duration)}</p>
        <p>N° ${receipt.id} · ${receipt.total} DT à payer sur place</p>${mapLink(p)}
        ${button('nav','Mes réservations','primary','bookings')}`);
    }
    case 'edit': return pitchForm(p);
    case 'locate': {
      const pos=await locationFix();
      for(const k of ['lat','lon']) $('#save').elements[k].value=pos[k].toFixed(6);
      return;
    }
    case 'block':
      return show('Bloquer un créneau',`<h3>${esc(p.name)}</h3>
        <form id="block" class="stack" data-id="${p.id}">
        <label>Date${dateInput(homeQuery().day)}</label>
        <div class="pair"><label>Heure<select name="start">${times(1080,p.opens,p.closes-60)}</select></label>
        <label>Durée<select name="duration">${durations(60)}</select></label></div>
        <button class="primary">Bloquer</button></form>`);
    case 'visibility': case 'approve':
      await api(action,{id,on:!(action==='visibility'?p.visible:p.approved)});
      return render();
    case 'access': case 'cancel': {
      const u=users.find(u=>u.id===id);
      return show(action==='cancel'?'Libérer ce créneau ?':(u.active?'Suspendre ':'Réactiver ')+u.name+' ?',
        `<p>${action==='cancel'?'Cette action est définitive.':'Les réservations existantes sont conservées.'}</p>
        ${button('confirm-'+action,'Confirmer','primary',id)}`);
    }
    case 'confirm-access': case 'confirm-cancel':
      await api(action.slice(8),{id,on:!users.find(u=>u.id===id)?.active});
      modal.close();
      return render();
  }
}
async function submit(form) {
  const b=Object.fromEntries(new FormData(form));
  const mode=form.id;
  if(mode==='search') {
    const fresh=await api('init');
    state.areas=fresh.areas;
    state.now=fresh.now;
    await search(readSearch());
    return $('#results').scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  if(mode==='filters') {
    const next={...readSearch(),radius:+b.radius};
    filters={size:+b.size,max:+b.max,order:b.order};
    await search(next);
    return modal.close();
  }
  if(mode==='register' && b.confirm!==b.password) throw Error('Les mots de passe ne correspondent pas.');
  if(['register','login','home'].includes(mode)) return signedIn(await api(mode,b));
  if(form.dataset.id) b.id=Number(form.dataset.id);
  for(const k of ['size','lat','lon','opens','closes','price','start','duration']) if(k in b) b[k]=Number(b[k]);
  await api(mode,b);
  modal.close();
  await render(mode==='block'?'bookings':'pitches');
  notify(mode==='block'?'Créneau bloqué':'Terrain enregistré');
}
async function run(control,fn) {
  if(control.disabled) return;
  control.disabled=true;
  try {
    if(modal.open) $('.error').textContent='';
    await fn();
  } catch(err) {
    if(err.status===401 && state.me) {
      state=await api('init');
      query=homeQuery();
      await render('search');
      auth();
    }
    if(modal.open) $('.error').textContent=err.message;
    else notify(err.message);
  } finally { control.disabled=false; }
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-action]');
  if(btn) run(btn,()=>act(btn.dataset.action,btn.dataset.id));
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  run(e.submitter||e.target.querySelector('[type=submit],.primary'),()=>submit(e.target));
});
document.addEventListener('change',e=>{
  if(e.target.form?.id!=='search') return;
  if(e.target.name==='duration') {
    const start=e.target.form.elements.start;
    const max=1440-Number(e.target.value);
    start.innerHTML=times(Math.min(max,Number(start.value)),0,max);
  }
  // Keep an old slot from being booked after editing the search fields.
  $('#results').innerHTML=empty('Recherche modifiée','Lance la recherche pour vérifier les disponibilités.');
});
modal.addEventListener('cancel',()=>pending=null);
try {
  state=await api('init');
  query=homeQuery();
  await render(Object.keys(pages())[0]);
} catch(err) {
  main.innerHTML=empty('Impossible de charger Takwira',esc(err.message)+'<br><a href="/">Réessayer</a>');
}
