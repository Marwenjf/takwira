import { randomBytes, createHash } from 'node:crypto';
import { hashPassword, matches } from './database.js';
import { areas, search, check, coordinates, nowTunis, slot, published } from './availability.js';

const digest = value => createHash('sha256').update(value).digest('hex');
const profile = 'id,name,email,role,home,active';
function field(value,max=100) {
  check(typeof value==='string' && value.trim() && value.length<=max, 'Vérifie les champs obligatoires.');
  return value.trim();
}
function pitchValues(b) {
  coordinates(b.lat,b.lon);
  check([5,6,7,8,11].includes(b.size) && ['sea','night','sunset'].includes(b.photo));
  check(Number.isInteger(b.price) && b.price>0 && b.price<=10000, 'Tarif invalide.');
  check([b.opens,b.closes].every(x=>Number.isInteger(x) && x>=0 && x<=1440 && x%30===0)
    && b.opens+60<=b.closes, 'Prévois au moins une heure entre ouverture et fermeture.');
  return [field(b.name,60),field(b.area,60),field(b.address,180),b.lat,b.lon,b.size,b.price,b.opens,b.closes,b.photo];
}
function future() {
  const t=nowTunis();
  return [t.day,t.day,t.minutes];
}

export function createApi(db,demo) {
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  const attempts=new Map();
  const publicInfo=me=>({me:me??null, demo, areas:[...areas(db).keys()].sort((a,b)=>a.localeCompare(b,'fr')), now:nowTunis()});

  return async function api(action,b,req,res) {
    const token=digest(req.headers.cookie?.match(/(?:^|; *)tk=([a-f0-9]{64})(?:;|$)/)?.[1]??'');
    const me=one(`SELECT ${profile} FROM users JOIN sessions ON uid=id WHERE token=? AND expires>? AND active=1`,token,Date.now());
    const cookie=(value,age)=>res.setHeader('Set-Cookie',
      `tk=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${age}`+
      (process.env.SECURE_COOKIE==='1'?'; Secure':''));
    if(action==='init') return publicInfo(me);
    if(action==='search') return search(db,b,me?.id??null);
    if(action==='logout') {
      run('DELETE FROM sessions WHERE token=?',token);
      cookie('',0);
      return publicInfo(null);
    }
    if(action==='login'||action==='register'||(demo && action==='demo')) {
      const ip=req.socket.remoteAddress, time=Date.now();
      for(const [key,x] of attempts) if(x.until<time) attempts.delete(key);
      if(!attempts.has(ip)) attempts.set(ip,{count:0,until:time+60000});
      check(++attempts.get(ip).count<=30,'Réessaie dans une minute.',429);
      let uid;
      if(action==='demo') {
        check(['admin','owner','player'].includes(b.role));
        uid=one('SELECT id FROM users WHERE email=?',b.role+'@example.test')?.id;
      } else {
        const email=field(b.email,180).toLowerCase();
        check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Adresse e-mail invalide.');
        check(typeof b.password==='string' && b.password.length>=8 && b.password.length<=128,'Mot de passe de 8 à 128 caractères requis.');
        if(action==='register') {
          check(['player','owner'].includes(b.role));
          const hash=await hashPassword(b.password);
          check(!one('SELECT 1 FROM users WHERE email=?',email),'Cette adresse est déjà inscrite.',409);
          uid=run('INSERT INTO users(name,email,password,role,home) VALUES(?,?,?,?,?)',
            field(b.name,60),email,hash,b.role,b.home?field(b.home,60):'').lastInsertRowid;
        } else {
          const user=one('SELECT * FROM users WHERE email=?',email);
          check(user && await matches(b.password,user.password),'E-mail ou mot de passe incorrect.',401);
          uid=user.id;
        }
      }
      const user=one('SELECT '+profile+' FROM users WHERE id=? AND active=1',uid);
      check(user,'Compte suspendu.',403);
      const raw=randomBytes(32).toString('hex');
      run('DELETE FROM sessions WHERE token=? OR expires<=?',token,Date.now());
      run('INSERT INTO sessions VALUES(?,?,?)',digest(raw),uid,Date.now()+604800000);
      cookie(raw,604800);
      return publicInfo(user);
    }
    check(me,'Connecte-toi pour continuer.',401);
    const player=me.role==='player', owner=me.role==='owner', admin=me.role==='admin';
    const allow=ok=>check(ok,'Accès refusé.',403);
    const ownPitch=id=>{
      const pitch=one('SELECT * FROM pitches WHERE id=?',id);
      allow(owner && pitch?.owner===me.id);
      return pitch;
    };
    switch(action) {
      case 'home':
        run('UPDATE users SET home=? WHERE id=?',b.home?field(b.home,60):'',me.id);
        return publicInfo(one('SELECT '+profile+' FROM users WHERE id=?',me.id));
      case 'favorite':
        allow(player);
        check(one('SELECT p.id FROM '+published+' WHERE p.id=?',b.id));
        run(b.on?'INSERT OR IGNORE INTO favorites(uid,pitch) VALUES(?,?)':'DELETE FROM favorites WHERE uid=? AND pitch=?',me.id,b.id);
        break;
      case 'book':
      case 'block': {
        const hold=action==='block';
        allow(hold?owner:player);
        const p=hold?ownPitch(b.id):one('SELECT p.* FROM '+published+' WHERE p.id=?',b.id);
        const {day,start,end,duration}=slot(b);
        check(p && start>=p.opens && end<=p.closes,'Terrain indisponible.',409);
        const total=hold?0:p.price*duration/60;
        check(hold || b.total===total,'Tarif modifié. Actualise la recherche.',409);
        try {
          const row=run('INSERT INTO bookings(player,pitch,day,start,end,total) VALUES(?,?,?,?,?,?)',
            hold?null:me.id,p.id,day,start,end,total);
          return {id:row.lastInsertRowid,total};
        } catch(err) {
          check(!err.message.includes('slot_taken'),'Le terrain ou le joueur a déjà une réservation sur ce créneau.',409);
          throw err;
        }
      }
      case 'bookings':
        return all(`SELECT b.*,p.name,p.area,p.address,p.photo,p.lat,p.lon,u.name customer,u.email contact
          FROM bookings b JOIN pitches p ON p.id=b.pitch LEFT JOIN users u ON b.player=u.id
          WHERE ${player?'b.player=?':owner?'p.owner=?':'1=1'} ORDER BY day,start`,...(admin?[]:[me.id]));
      case 'cancel': {
        const item=one(`SELECT player,owner FROM bookings b JOIN pitches p ON b.pitch=p.id
          WHERE b.id=? AND b.canceled=0 AND (day>? OR (day=? AND start>?))`,b.id,...future());
        check(item,'Ce créneau ne peut plus être annulé.',409);
        allow(admin || item.player===me.id || item.owner===me.id);
        run('UPDATE bookings SET canceled=1 WHERE id=?',b.id);
        break;
      }
      case 'pitches':
        allow(owner || admin);
        return all(`SELECT p.*,u.name manager,u.active FROM pitches p JOIN users u ON p.owner=u.id
          ${owner?'WHERE p.owner=?':''} ORDER BY p.id DESC`,...(owner?[me.id]:[]));
      case 'save': {
        allow(owner);
        const values=pitchValues(b);
        if(b.id) {
          const old=ownPitch(b.id);
          const moving=['address','lat','lon','area','size'].some(k=>old[k]!==b[k]);
          check(!one(`SELECT 1 FROM bookings WHERE pitch=? AND canceled=0
            AND (day>? OR (day=? AND start>?)) AND (? OR start<? OR end>?)`,b.id,...future(),+moving,b.opens,b.closes),
            'Des réservations ou blocages à venir sont incompatibles avec ces changements.',409);
          const review=moving || b.name!==old.name;
          run(`UPDATE pitches SET name=?,area=?,address=?,lat=?,lon=?,size=?,price=?,opens=?,closes=?,photo=?,approved=?
            WHERE id=?`,...values,review?0:old.approved,b.id);
        } else {
          run(`INSERT INTO pitches(name,area,address,lat,lon,size,price,opens,closes,photo,owner)
            VALUES(?,?,?,?,?,?,?,?,?,?,?)`,...values,me.id);
        }
        break;
      }
      case 'visibility':
        ownPitch(b.id);
        run('UPDATE pitches SET visible=? WHERE id=?',+!!b.on,b.id);
        break;
      case 'approve':
        allow(admin);
        run('UPDATE pitches SET approved=? WHERE id=?',+!!b.on,b.id);
        break;
      case 'users':
        allow(admin);
        return all('SELECT '+profile+' FROM users ORDER BY id DESC');
      case 'access':
        allow(admin);
        check(one("SELECT 1 FROM users WHERE id=? AND role!='admin'",b.id),'Utilisateur invalide.');
        run('UPDATE users SET active=? WHERE id=?',+!!b.on,b.id);
        if(!b.on) run('DELETE FROM sessions WHERE uid=?',b.id);
        break;
      default: check(false,'Action inconnue.',404);
    }
    return {ok:true};
  };
}
