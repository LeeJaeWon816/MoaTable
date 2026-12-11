'use strict';
// Real, source-attributed operating hours. Never synthesize unknown hours.
// Google Places (New) optional billed API; OSM Overpass is best-effort, incomplete.
const fs = require('fs');
const path = require('path');
const GOOGLE_KEY = (() => {
  if (process.env.GOOGLE_PLACES_API_KEY) return process.env.GOOGLE_PLACES_API_KEY.trim();
  try { return fs.readFileSync(path.join(__dirname, 'google-places-key.txt'), 'utf8').replace(/^\uFEFF/, '').trim(); } catch { return ''; }
})();
const cache = new Map();
const emptyWeek = () => Array.from({length:7}, () => ({closed:true}));
const norm = s => String(s || '').toLowerCase().replace(/[^가-힣a-z0-9]/g, '');
const minutes = (t) => Number(t.slice(0,2))*60 + Number(t.slice(3,5));
const time = mins => String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
function createDay(ranges) {
  if (!ranges.length) return {closed:true};
  const sorted=[...ranges].sort((a,b)=>a[0]-b[0]);
  if (sorted.length>2 || sorted.some(([a,b])=>a<0||a>=1440||b<=a||b>2880)) return null;
  if(sorted.length===2 && sorted[0][1]>sorted[1][0])return null;
  const first=sorted[0],last=sorted.at(-1);
  const result={open:time(first[0]),close:time(last[1]%1440)};
  if(last[1]>1440 || last[1]===1440)result.closeNextDay=true;
  if (sorted.length===2 && first[1]<last[0]) {
    if(first[1]>=1440 || last[0]>=1440)return null;
    result.breakStart=time(first[1]);result.breakEnd=time(last[0]);
  }
  return result;
}
function fromGoogle(periods) {
  if (!Array.isArray(periods)||!periods.length)return null;
  const groups=Array.from({length:7},()=>[]);
  // Documented Google 24/7 format: one open point and no close point.
  if(periods.length===1 && periods[0].open && !periods[0].close){
    return Array.from({length:7},()=>({open:'00:00',close:'00:00',allDay:true}));
  }
  for(const item of periods){
    const a=item.open,b=item.close;
    if(!a||!b||![a.day,b.day].every(d=>Number.isInteger(d)&&d>=0&&d<7))return null;
    const start=(a.hour||0)*60+(a.minute||0),end=(b.hour||0)*60+(b.minute||0);
    if(start<0||start>=1440||end<0||end>=1440)return null;
    const dayDifference=(b.day-a.day+7)%7;
    if(dayDifference>1)return null;
    const finish=end+dayDifference*1440;
    if(finish<=start || finish-start>1440)return null;
    groups[a.day].push([start,finish]);
  }
  const week=groups.map(createDay);
  return week.every(Boolean)?week:null;
}
const DAYS={Su:0,Mo:1,Tu:2,We:3,Th:4,Fr:5,Sa:6};
function expandDays(expr) {
  if (!expr) return [0,1,2,3,4,5,6];
  let out=new Set();
  for (const token of expr.split(',')) {
    const range=token.split('-');
    if(!range.every(s => s in DAYS) || range.length > 2) return null;
    const start=DAYS[range[0]],finish=DAYS[range.at(-1)];
    let i=start; for(let n=0;n<7;n++){out.add(i);if(i===finish)break;i=(i+1)%7;}
  }
  return [...out];
}
function fromOSM(raw) {
  if (typeof raw!=='string') return null;
  const clean=raw.trim();if(clean==='24/7')return Array.from({length:7},()=>({open:'00:00',close:'00:00',allDay:true}));
  // Support predictable weekly patterns only. Reject PH/SH, sunrise, overnight, and other rules.
  if (!clean || /\b(?:PH|SH|sunrise|sunset|week|off\s+\w)\b/i.test(clean)) return null;
  const groups=Array.from({length:7},()=>null);
  for(const rule of clean.split(';').map(x=>x.trim()).filter(Boolean)) {
    const m=rule.match(/^(?:(Su|Mo|Tu|We|Th|Fr|Sa)(?:[-,](?:Su|Mo|Tu|We|Th|Fr|Sa))*)?\s*(off|closed|(?:[0-2]\d:[0-5]\d\s*-\s*[0-2]\d:[0-5]\d)(?:\s*,\s*[0-2]\d:[0-5]\d\s*-\s*[0-2]\d:[0-5]\d)*)$/i);
    if(!m) return null;
    const index=rule.indexOf(m[2]);const daySpec=rule.slice(0,index).trim();
    const days=expandDays(daySpec);if(!days)return null;
    const openRule=/^(off|closed)$/i.test(m[2])?[]:m[2].split(',').map(x=>x.trim().split(/\s*-\s*/).map(minutes));
    for(const d of days)groups[d]=openRule;
  }
  if(groups.every(x=>x===null))return null;
  const week=groups.map(x=>createDay(x||[]));
  return week.every(Boolean)?week:null;
}
function nearEnough(a,b,maxMeters=300){
  if(!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||!Number.isFinite(b.lat)||!Number.isFinite(b.lon))return false;
  const x=(a.lat-b.lat)*111000,y=(a.lon-b.lon)*111000*Math.cos(a.lat*Math.PI/180);
  return Math.hypot(x,y)<=maxMeters;
}
function addressMatches(a,b) {
  // Strict enough to avoid attributing one chain branch's hours to a different branch.
  const one=String(a||''),two=String(b||'');
  const road=one.match(/([가-힣0-9]+(?:대로|로|길)(?:\d+번길)?)\s*(\d+(?:-\d+)?)/);
  if(road && two.includes(road[1])){
    const target=two.slice(two.indexOf(road[1])+road[1].length);
    const number=target.match(/\d+(?:-\d+)?/);
    return !!number && number[0]===road[2];
  }
  return !!one && !!two && norm(one).slice(-16)===norm(two).slice(-16);
}
// Kakao and Google can describe the same restaurant using different suffixes
// (e.g. "한그릇뚝딱 백반뷔페" vs. "한그릇뚝딱 한식뷔페").
// Never match by name alone: also require identical road address or proximity.
const shortBrand = name => {
  const original=norm(name);
  let reduced=original;
  for(let n=0;n<2;n++)reduced=reduced.replace(/(?:한식뷔페|백반뷔페|한식당|일반음식점|뷔페|레스토랑|음식점|식당|본점|직영점)$/,'');
  return reduced.length>=5?reduced:original;
};
function matchNameStrength(a,b) {
  const x=norm(a),y=norm(b);
  if(!x||!y)return 0;
  if(x===y)return 100;
  if((x.length>=5&&y.includes(x))||(y.length>=5&&x.includes(y)))return 94;
  const u=shortBrand(a),v=shortBrand(b);
  if(u.length>=5&&v.length>=5&&u===v)return 88;
  return 0;
}
function distanceMeters(a,b) {
  if(!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||!Number.isFinite(b.lat)||!Number.isFinite(b.lon))return Infinity;
  const x=(a.lat-b.lat)*111000, y=(a.lon-b.lon)*111000*Math.cos(a.lat*Math.PI/180);
  return Math.hypot(x,y);
}
const placeSearchFields='places.id,places.displayName,places.formattedAddress,places.location,places.businessStatus';
async function googlePost(endpoint,body,fields) {
  const r=await fetch('https://places.googleapis.com/v1/'+endpoint, {
    method:'POST', headers:{'Content-Type':'application/json','X-Goog-Api-Key':GOOGLE_KEY,'X-Goog-FieldMask':fields},
    body:JSON.stringify(body),signal:AbortSignal.timeout(8000)
  });
  if(!r.ok){let data={};try{data=await r.json()}catch{}throw new Error('Google Places HTTP '+r.status+(data.error?.message?' — '+String(data.error.message).slice(0,160):''));}
  const data=await r.json();return Array.isArray(data.places)?data.places:[];
}
async function googlePlaceDetails(id) {
  if(!/^[A-Za-z0-9_-]{4,250}$/.test(id))throw Error('Google Place ID 형식이 올바르지 않습니다.');
  const r=await fetch('https://places.googleapis.com/v1/places/'+encodeURIComponent(id), {
    headers:{'X-Goog-Api-Key':GOOGLE_KEY,'X-Goog-FieldMask':'regularOpeningHours,googleMapsUri'},
    signal:AbortSignal.timeout(8000)
  });
  if(!r.ok){let data={};try{data=await r.json()}catch{}throw new Error('Google Places Details HTTP '+r.status+(data.error?.message?' — '+String(data.error.message).slice(0,160):''));}
  return r.json();
}
const googleMissCache=new Map();
async function googleLookup(store) {
  if(!GOOGLE_KEY)return {result:null,reason:'Google Places 키가 설정되지 않았습니다.'};
  const lat=store.lat==null?NaN:Number(store.lat),lon=store.lon==null?NaN:Number(store.lon);
  const coordsOK=Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=33&&lat<=39&&lon>=124&&lon<=132;
  const location={lat,lon};
  const key=[store.name,store.address,store.sigungu,store.emd,coordsOK?lat.toFixed(4):'',coordsOK?lon.toFixed(4):''].join('|');
  const previous=googleMissCache.get(key);
  if(previous&&previous.expires>Date.now())return {result:null,reason:previous.reason+' (동일 요청은 3분간 재호출하지 않음)'};

  // Get inexpensive identity fields first. Only fetch billable hours for an
  // independently verified restaurant, never all search candidates.
  const seen=new Map();let calls=0;
  const add=results=>{calls++;for(const place of results){if(place?.id&&!seen.has(place.id))seen.set(place.id,place);}};
  const bias=coordsOK?{circle:{center:{latitude:lat,longitude:lon},radius:600}}:undefined;
  const primary=[store.name,store.sigungu,store.emd].filter(Boolean).join(' ').trim()||[store.name,store.address].filter(Boolean).join(' ');
  const secondary=coordsOK?String(store.name||'').trim():[store.name,store.address].filter(Boolean).join(' ').trim();
  async function textLookup(text) {
    const body={textQuery:text,languageCode:'ko',regionCode:'KR',maxResultCount:12};
    if(bias)body.locationBias=bias;
    add(await googlePost('places:searchText',body,placeSearchFields));
  }
  const scoreCandidate=place=>{
    if(place.businessStatus&&place.businessStatus!=='OPERATIONAL')return null;
    const strength=matchNameStrength(store.name,place.displayName?.text);
    if(!strength)return null;
    const actual={lat:Number(place.location?.latitude),lon:Number(place.location?.longitude)};
    const meters=distanceMeters(location,actual);
    const addressMatch=addressMatches(store.address,place.formattedAddress);
    // A name variant is never accepted at a remote location. Full names can
    // tolerate the more usual mapping offsets; aliases require close distance.
    const maxDist=strength>=94?180:100;
    if(!addressMatch&&(!coordsOK||meters>maxDist))return null;
    return {place,score:strength+(addressMatch?45:0)+(Number.isFinite(meters)?Math.max(0,(200-meters)/20):0),meters};
  };
  const matches=()=>[...seen.values()].map(scoreCandidate).filter(Boolean).sort((a,b)=>b.score-a.score);
  await textLookup(primary);
  if(!matches().length&&secondary&&secondary!==primary)await textLookup(secondary);
  // When Text Search returns unrelated businesses, use a small local scan;
  // this is still verified with both brand and address/coordinates.
  if(!matches().length&&coordsOK){
    add(await googlePost('places:searchNearby',{
      maxResultCount:20,rankPreference:'DISTANCE',languageCode:'ko',regionCode:'KR',
      locationRestriction:{circle:{center:{latitude:lat,longitude:lon},radius:200}}
    },placeSearchFields));
  }
  const candidates=matches();
  let reason='';
  if(!candidates.length){
    reason=`Google Places: 검색 ${calls}회에서 동일 매장을 확인하지 못했습니다. (검색 후보 ${seen.size}개, 이름 또는 주소/위치 불일치). Google에 매장이 등록되지 않았거나 카카오와 상호가 다를 수 있습니다.`;
  }else if(candidates.length>1&&Math.abs(candidates[0].score-candidates[1].score)<5){
    reason='Google Places: 이름과 위치가 비슷한 매장이 여러 곳이어서 잘못된 영업시간을 자동 적용하지 않았습니다.';
  }else{
    const details=await googlePlaceDetails(candidates[0].place.id);
    const periods=details.regularOpeningHours?.periods;
    if(!periods?.length)reason='Google Places: 같은 매장을 찾았지만 정규 영업시간 데이터가 등록되어 있지 않습니다.';
    else {
      const schedule=fromGoogle(periods);
      if(schedule)return {result:{schedule,source:'Google Maps',detail:'정규 운영시간(특별휴무일 제외)',url:details.googleMapsUri||''},reason:''};
      reason='Google Places: 영업시간 데이터는 있으나 현재 프로그램에서 해석할 수 없는 복잡한 시간표입니다.';
    }
  }
  googleMissCache.set(key,{reason,expires:Date.now()+3*60*1000});
  return {result:null,reason};
}
let osmRateLimitedUntil = 0;
async function osmLookup(store) {
  if(Date.now()<osmRateLimitedUntil)throw Error('OSM 서버의 요청 제한(HTTP 429)으로 5분 동안 재조회하지 않습니다.');
  const lat=Number(store.lat),lon=Number(store.lon);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<33||lat>39||lon<124||lon>132)return null;
  const query=`[out:json][timeout:8];(nwr["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]["opening_hours"](around:250,${lat},${lon}););out center tags;`;
  const r=await fetch('https://overpass.kumi.systems/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(7500)});
  if(!r.ok){if(r.status===429)osmRateLimitedUntil=Date.now()+5*60*1000;throw Error('OSM 서버 HTTP '+r.status);}
  const data=await r.json();
  for(const p of data.elements||[]){
    const a=norm(store.name),b=norm(p.tags?.['name:ko']||p.tags?.name);
    if (!a || !b || (a!==b && !(a.length>=5 && b.includes(a))))continue;
    const coords={lat:p.lat??p.center?.lat,lon:p.lon??p.center?.lon};
    if(!nearEnough({lat,lon},coords,160))continue;
    const schedule=fromOSM(p.tags.opening_hours);
    if(schedule)return {schedule,source:'OpenStreetMap',detail:'공개 등록된 요일별 운영시간(예외일 제외)',url:'https://www.openstreetmap.org/'+p.type+'/'+p.id};
  }
  return null;
}
async function lookup(store,{force=false}={}) {
  // Do not overwrite pre-existing/manual schedules without explicit request.
  if(store.schedule && !force)return {found:true,source:store.hours_source||'기존 저장값',schedule:JSON.parse(store.schedule),persisted:true};
  const k=String(store.id||store.name)+'|'+store.address;
  const cached=cache.get(k);if(cached && cached.expires>Date.now() && !force)return cached.value;
  const errors=[];let hit=null;
  if(GOOGLE_KEY)try{const google=await googleLookup(store);hit=google.result;if(!hit&&google.reason)errors.push(google.reason)}catch(e){errors.push('Google Places: '+e.message)}
  if(!hit && Number.isFinite(Number(store.lat)) && store.lat!=null)try{hit=await osmLookup(store)}catch(e){errors.push('OpenStreetMap: '+e.message)}
  const anyLookup=!!GOOGLE_KEY || (store.lat!=null && store.lon!=null);
  const value=hit?{found:true,...hit}:{found:false,source:null,message:!anyLookup ? '자동 조회에 필요한 위치 좌표 또는 Google Places API 키가 없습니다. 관리자에서 직접 설정하거나 API 키를 연결해 주세요.' : errors.length ? '운영시간을 확인하지 못했습니다. '+errors.join(' / ') : '공개 API에 확인 가능한 운영시간이 없습니다. 관리자 화면에서 매장에 확인 후 설정해 주세요.'};
  // Google Maps content is never cached or saved. OSM / negative lookups may be memoized.
  if (!hit || hit.source!=='Google Maps')cache.set(k,{value,expires:Date.now()+(hit?24*3600*1000:15*60*1000)});
  return value;
}
module.exports={lookup,hasGoogleKey:!!GOOGLE_KEY,fromGoogle,fromOSM};
