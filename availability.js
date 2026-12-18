export function check(ok, message = 'Données invalides.', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

export function nowTunis() {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Africa/Tunis', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  }).formatToParts(new Date());
  const t = Object.fromEntries(parts.map(p => [p.type,p.value]));
  const day = [t.year,t.month,t.day].join('-');
  return { day, minutes: Number(t.hour)*60 + Number(t.minute),
    maxDay: new Date(Date.parse(day)+90*86400000).toISOString().slice(0,10) };
}

export function slot(input) {
  const {day,start,duration} = input;
  const now = nowTunis();
  check(typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day) &&
    day >= now.day && day <= now.maxDay, 'Choisis une date dans les 90 prochains jours.');
  const end = start + duration;
  check(Number.isInteger(start) && start >= 0 && start%30===0 &&
    [60,90,120].includes(duration) && end<=1440, 'Créneau invalide.');
  check(day > now.day || start > now.minutes, 'Ce créneau est déjà passé.');
  return { day, start, end, duration };
}

export function coordinates(lat,lon) {
  check(Number.isFinite(lat) && Math.abs(lat)<=90 && Number.isFinite(lon) && Math.abs(lon)<=180,
    'Coordonnées GPS invalides.');
}
function km(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((a.lat-b.lat)*rad/2)**2 +
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(h,1)));
}

// Approximate centers. New areas also become searchable when a pitch is published.
const centers = {
  'La Marsa':[36.878,10.325], 'Carthage':[36.855,10.324], 'La Goulette':[36.818,10.305],
  'Le Kram':[36.835,10.316], 'Les Berges du Lac':[36.839,10.246],
  'Tunis Médina':[36.798,10.171], 'Ariana Ville':[36.862,10.195],
  'La Soukra':[36.88,10.255], 'Raoued':[36.915,10.177], 'El Menzah':[36.839,10.178],
  'El Omrane':[36.821,10.158], 'Bardo':[36.809,10.138], 'Manouba':[36.811,10.095],
  'Ben Arous':[36.754,10.218], 'Radès':[36.77,10.275], 'Mégrine':[36.77,10.236],
  'Sousse Médina':[35.827,10.638], 'Sfax Ville':[34.74,10.761], 'Nabeul':[36.452,10.734],
  'Hammamet':[36.4,10.615], 'Bizerte Nord':[37.277,9.873], 'Monastir':[35.77,10.825]
};
export const published = 'pitches p JOIN users u ON p.owner=u.id AND u.active=1 AND p.approved=1 AND p.visible=1';
export function areas(db) {
  const map = new Map(Object.entries(centers));
  for (const p of db.prepare('SELECT area,avg(lat) lat,avg(lon) lon FROM '+published+' GROUP BY area').all())
    if (!map.has(p.area)) map.set(p.area,[p.lat,p.lon]);
  return map;
}
export function search(db, input, uid) {
  const { day,start,end,duration } = slot(input);
  let origin;
  if (input.gps) {
    coordinates(input.gps.lat,input.gps.lon);
    origin = input.gps;
  } else if (input.area) {
    const point = areas(db).get(input.area);
    check(point, 'Sélectionne une délégation dans la liste ou utilise ta position.');
    origin = {lat:point[0],lon:point[1]};
  }
  check([3,5,10,20,50].includes(input.radius));
  const rows = db.prepare(`SELECT p.*, EXISTS(SELECT 1 FROM favorites WHERE uid=? AND pitch=p.id) favorite
    FROM ${published} WHERE opens<=? AND closes>=? AND NOT EXISTS(
      SELECT 1 FROM bookings WHERE pitch=p.id AND canceled=0 AND day=? AND start<? AND end>?
    ) ORDER BY p.id`).all(uid,start,end,day,end,start);
  return rows.map(p=>({...p, distance:origin ? km(p,origin) : null, total:p.price*duration/60}))
    .filter(p=>p.distance===null || p.distance<=input.radius)
    .sort((a,b)=>a.distance-b.distance);
}
