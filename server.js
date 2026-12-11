'use strict';
const express=require('express');const path=require('path');const db=require('./db');
const regions=require('./regions');const provider=require('./provider');const hours=require('./hours');const booking=require('./booking');const exhibition=require('./exhibition');
const app=express();const PORT=process.env.PORT||3000;
const ACTIVE=`(status IS NULL OR status NOT IN ('예약취소','취소','cancelled'))`;
app.use(express.json({limit:'70kb'}));app.use(express.static(path.join(__dirname,'public')));
const fail=(res,code,message)=>res.status(code).json({message});
const run=(sql,args=[])=>new Promise((ok,no)=>db.run(sql,args,function(e){e?no(e):ok({lastID:this.lastID,changes:this.changes})}));
const get=(sql,args=[])=>new Promise((ok,no)=>db.get(sql,args,(e,row)=>e?no(e):ok(row)));
const all=(sql,args=[])=>new Promise((ok,no)=>db.all(sql,args,(e,rows)=>e?no(e):ok(rows)));
const wrap=fn=>(req,res)=>Promise.resolve(fn(req,res)).catch(e=>{console.error(e);fail(res,500,e.message==='fetch failed'?'외부 장소 정보 서버에 연결하지 못했습니다.':'처리 중 오류가 발생했습니다. '+e.message)});
function parseSchedule(s){try{const obj=typeof s==='string'?JSON.parse(s):s;return booking.validSchedule(obj)?obj:null;}catch{return null}}
function isDate(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return false;const v=new Date(d+'T00:00:00Z');return !isNaN(v)&&v.toISOString().slice(0,10)===d}
const kst=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,16);
function prevDate(date){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)}
function place(row){return {...row,id:Number(row.id),schedule:parseSchedule(row.schedule),hours_source:row.hours_source||'',demo:row.source==='demo'}}
async function existingPlace(id){return get('SELECT * FROM restaurants WHERE id=?',[id])}
async function availability(id,date,exclude){
 const store=await existingPlace(id);if(!store)throw Error('음식점을 찾지 못했습니다.');
 const saved=parseSchedule(store.schedule);
 const manual=!!saved && store.hours_source==='관리자 직접 입력';
 // When Google is configured, prefer fresh Google hours over older seeded/OSM schedules.
 // Explicit administrator-entered hours take precedence, and Google hours are never saved.
 const queryLive=hours.hasGoogleKey && !manual;
 const auto=(!saved || queryLive) ? await hours.lookup(queryLive?{...store,schedule:null}:store,{force:queryLive}) : null;
 // When no trusted or admin-entered hours are available, use a clearly labeled
 // exhibition-only schedule. Do not persist the fallback to the real restaurant.
 const verifiedSchedule=manual ? saved : (auto?.found ? auto.schedule : saved);
 const exhibitionFallback=!verifiedSchedule && exhibition.enabled;
 const schedule=verifiedSchedule || (exhibitionFallback ? exhibition.schedule : null);
 const candidates=schedule?booking.timesForDate(schedule,date):[];
 // Account for sessions overlapping half-hour booking slots. Capacity is a local demo limit,
 // not a live table count at the real restaurant.
 const rows=await all(`SELECT date,time FROM reservations WHERE restaurant_id=? AND date IN (?,?) AND id<>? AND ${ACTIVE}`,[id,date,prevDate(date),exclude||-1]);
 const toMinutes=(dateStr,timeStr)=>Math.round((Date.parse(dateStr+'T'+timeStr+':00Z')-Date.parse(date+'T00:00:00Z'))/60000);
 const times=candidates.map(time=>{
   const start=booking.minutes(time);
   const simultaneous=rows.filter(r=>{const other=toMinutes(r.date,r.time);return start<other+60 && start+60>other}).length;
   return {time,remaining:Math.max(0,5-simultaneous),available:`${date}T${time}`>kst()&&simultaneous<5};
 });
 const source=exhibitionFallback?'시연용 임시 운영시간':
   (auto?.found ? auto.source : (saved?(store.hours_source||'등록 영업시간'):''));
 return {restaurant:{...place(store),schedule,hours_source:source},times,
  hoursFound:!!schedule,hoursSource:source,
  exhibitionFallback, hoursUrl:exhibitionFallback?'':(auto?.url||''),
  warning:exhibitionFallback?'실제 영업시간 확인이 되지 않아 전시용 임시 운영시간을 표시합니다. 실제 영업정보가 아니며 예약은 음식점에 전달되지 않습니다.':
    (!schedule?(auto?.message||'영업시간을 확인하지 못했습니다.'):'')};
}



app.get('/api/regions',(_req,res)=>res.json(regions.all()));
app.get('/api/status',(_req,res)=>res.json({provider:provider.provider,apiKeyConfigured:provider.hasKey,regions:regions.all().mode,realReservation:false,realNamesOnly:true,googleHoursConfigured:hours.hasGoogleKey,openStreetMapHoursAvailable:true,exhibitionFallbackEnabled:exhibition.enabled}));
app.get('/api/places',wrap(async(req,res)=>{
 const {sido='',sigungu='',emd='',keyword=''}=req.query;
 if(!regions.check(sido,sigungu,emd))return fail(res,400,'유효한 시·도, 시·군·구, 읍·면·동을 선택해 주세요.');
 if(String(keyword).length>30)return fail(res,400,'검색어는 30자 이하로 입력하세요.');
 let local=await all("SELECT * FROM restaurants WHERE sido=? AND sigungu=? AND emd=? AND COALESCE(source,'')<>'demo' ORDER BY id DESC",[sido,sigungu,emd]);
 let remote=[],warning='';
 try{
   // 외부 서비스가 차단되더라도 검색 화면이 장시간 멈추지 않도록 제한한다.
   const found=await Promise.race([
     provider.find(sido,sigungu,emd,String(keyword)),
     new Promise((_,reject)=>setTimeout(()=>reject(new Error('외부 장소 검색 연결 시간이 초과됐습니다')),6500))
   ]);
   remote=found.places; warning=found.warning||'';
 }catch(e){warning='외부 음식점 검색을 사용할 수 없습니다: '+e.message}
 // Do not invent places if an external lookup fails. Show only sourced local records.
 if(!local.length&&!remote.length && !warning)warning='선택한 지역에서 실제 음식점을 찾지 못했습니다. 카카오 API 키 설정이나 다른 검색어를 확인해 주세요.';
 const term=String(keyword).trim().toLowerCase();
 const filtered=local.filter(p=>!term||[p.name,p.category,p.description].some(x=>String(x||'').toLowerCase().includes(term)));
 const seenNames=new Set(filtered.map(p=>String(p.name).replace(/\s/g,'').toLowerCase()));
 const combined=[...filtered.map(place),...remote.filter(p=>!seenNames.has(String(p.name).replace(/\s/g,'').toLowerCase()))];
 if(!combined.length)warning=(warning?warning+' / ':'')+'일치하는 실제 음식점이 없습니다. 지역이나 검색어를 변경해 주세요.';
 res.json({places:combined,warning,provider:provider.provider,realNamesOnly:true,apiKeyConfigured:provider.hasKey});
}));
app.post('/api/restaurants/import',wrap(async(req,res)=>{
 const key=String(req.body?.key||'');const cached=provider.getCached(key);
 if(!cached)return fail(res,400,'장소 검색 결과가 만료됐습니다. 지역 검색을 다시 실행하세요.');
 const {sido,sigungu,emd}=req.body;
 if(!regions.check(sido,sigungu,emd))return fail(res,400,'지역을 다시 선택하세요.');
 let row=await get('SELECT * FROM restaurants WHERE source=? AND external_id=?',[cached.source,cached.external_id]);
 if(!row){
   const q=await run(`INSERT INTO restaurants (name,description,sido,sigungu,emd,address,category,phone,source,external_id,place_url,schedule,lat,lon,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`,
    [cached.name,'공개 장소 데이터로 찾은 음식점',sido,sigungu,emd,cached.address,cached.category,cached.phone,cached.source,cached.external_id,cached.place_url,cached.schedule,cached.lat,cached.lon]);
   row=await existingPlace(q.lastID);
 }
 res.json(place(row));
}));
app.get('/api/restaurants',wrap(async(_req,res)=>res.json((await all("SELECT * FROM restaurants WHERE COALESCE(source,'')<>'demo' ORDER BY id DESC")).map(place))));
// Auto-fetch verified public weekly opening hours on demand when a restaurant is selected.
// No batch fetching: avoids API costs and rate-limiting for unselected restaurants.
app.post('/api/restaurants/:id/hours/auto',wrap(async(req,res)=>{
 const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<=0)return fail(res,400,'음식점 ID가 잘못됐습니다.');
 const store=await existingPlace(id);if(!store)return fail(res,404,'음식점을 찾지 못했습니다.');
 // Manual/previously sourced hours are never overwritten automatically.
 if(parseSchedule(store.schedule) && (!hours.hasGoogleKey || store.hours_source==='관리자 직접 입력'))return res.json({found:true,restaurant:place(store),source:store.hours_source||'기존 등록 영업시간',existing:true});
 let located=store;
 let coordState='';
 if((store.lat==null||store.lon==null) && provider.hasKey){
   try{
     const pos=await provider.resolveCoordinates(store);
     if(pos.found){located={...store,lat:pos.lat,lon:pos.lon};coordState='카카오에서 음식점 위치 좌표를 확인했습니다. ';}
     else coordState='위치 좌표 확인 실패: '+pos.reason+' ';
   }catch(err){coordState='카카오 좌표 조회 오류: '+err.message+' ';}
 }
 // A verified coordinate allows an OSM query; it does NOT guarantee an hours entry.
 const result=await hours.lookup((hours.hasGoogleKey?{...located,schedule:null}:located),{force:hours.hasGoogleKey||located!==store});
 if(!result.found){
   result.message=coordState+(result.message||'공개 영업시간 정보를 찾지 못했습니다.')+
     (hours.hasGoogleKey ? ' Google 키는 설정되어 있지만 해당 매장의 운영시간을 가져오지 못했습니다. 실제 영업시간을 매장에 확인한 후 관리자에서 직접 입력할 수 있습니다.' : ' 카카오 장소 검색은 영업시간을 제공하지 않습니다. Google Places 키를 등록하거나 관리자에서 확인된 시간을 직접 설정해 주세요.');
 }
 if(result.found && result.schedule && result.source!=='Google Maps'){
   await run(`UPDATE restaurants SET schedule=?,hours_source=?,hours_checked_at=datetime('now'),updated_at=datetime('now') WHERE id=? AND (schedule IS NULL OR schedule='')`,[JSON.stringify(result.schedule),result.source,id]);
 }
 const updated=place(await existingPlace(id));
 res.json({...result,restaurant:result.found?{...updated,schedule:result.source==='Google Maps'?result.schedule:(updated.schedule||result.schedule),hours_source:result.source==='Google Maps'?result.source:(updated.hours_source||result.source)}:updated});
}));
app.put('/api/restaurants/:id/schedule',wrap(async(req,res)=>{
 const id=Number(req.params.id),schedule=parseSchedule(req.body.schedule);
 if(!Number.isSafeInteger(id)||id<=0||!schedule)return fail(res,400,'운영시간 입력이 올바르지 않습니다.');
 // End clock may be earlier than start clock: closing occurs on the next day.
 for(const d of schedule){if(!booking.validSchedule(Array(7).fill(d)))return fail(res,400,'영업시간 또는 휴게시간 입력을 확인해 주세요.');}
 const result=await run("UPDATE restaurants SET schedule=?,hours_source='관리자 직접 입력',updated_at=datetime('now') WHERE id=?",[JSON.stringify(schedule),id]);
 if(!result.changes)return fail(res,404,'음식점을 찾을 수 없습니다.');res.json({message:'영업시간이 저장됐습니다.'});
}));
app.get('/api/availability',wrap(async(req,res)=>{
 const id=Number(req.query.restaurant_id),date=String(req.query.date||''),exclude=Number(req.query.exclude_id)||0;
 if(!Number.isSafeInteger(id)||id<=0||!isDate(date))return fail(res,400,'음식점과 날짜를 선택해 주세요.');
 res.json(await availability(id,date,exclude));
}));
app.get('/api/reservations',wrap(async(_req,res)=>res.json(await all(`SELECT r.*,COALESCE(t.name,'삭제된 음식점') restaurant_name, t.sido,t.sigungu,t.emd FROM reservations r LEFT JOIN restaurants t ON CAST(t.id AS TEXT)=CAST(r.restaurant_id AS TEXT) ORDER BY r.date DESC,r.time DESC,r.id DESC`))));
async function saveReservation(req,res,id){
 const {restaurant_id,name,date,time,people}=req.body||{};const storeId=Number(restaurant_id),persons=Number(people);
 if(!Number.isSafeInteger(storeId)||storeId<=0||typeof name!=='string'||!name.trim()||name.trim().length>60||!isDate(date)||!/^\d\d:\d\d$/.test(time||'')||!Number.isSafeInteger(persons)||persons<1||persons>20)return fail(res,400,'예약 정보를 올바르게 입력해 주세요.');
 if(`${date}T${time}`<=kst())return fail(res,400,'지난 날짜와 시간은 예약할 수 없습니다.');
 if(id){const old=await get('SELECT * FROM reservations WHERE id=?',[id]);if(!old)return fail(res,404,'예약을 찾지 못했습니다.');if(['예약취소','취소','cancelled'].includes(old.status))return fail(res,400,'취소된 예약은 수정할 수 없습니다.');}
 const av=await availability(storeId,date,id||0);const target=av.times.find(x=>x.time===time);
 if(!av.restaurant.schedule)return fail(res,409,'이 매장은 영업시간 확인이 필요합니다. 관리자 화면에서 운영시간을 설정해 주세요.');
 if(!target)return fail(res,409,'선택한 시간은 매장의 영업시간 또는 휴게시간 밖입니다.');
 if(!target.available)return fail(res,409,'해당 시간 예약이 마감되었습니다.');
 if(id){await run('UPDATE reservations SET restaurant_id=?,name=?,date=?,time=?,people=? WHERE id=?',[storeId,name.trim(),date,time,persons,id]);res.json({message:'예약이 수정되었습니다.',id});}
 else {const x=await run(`INSERT INTO reservations(restaurant_id,name,date,time,people,status)VALUES(?,?,?,?,?,'예약 완료')`,[storeId,name.trim(),date,time,persons]);res.status(201).json({message:'시연 예약이 저장되었습니다. 실제 매장에는 전달되지 않습니다.',id:x.lastID});}
}
app.post('/api/reservations',wrap(async(req,res)=>saveReservation(req,res)));
app.put('/api/reservations/:id',wrap(async(req,res)=>saveReservation(req,res,Number(req.params.id))));
app.patch('/api/reservations/:id/cancel',wrap(async(req,res)=>{
 const x=await run(`UPDATE reservations SET status='예약취소' WHERE id=? AND ${ACTIVE}`,[req.params.id]);
 if(!x.changes)return fail(res,404,'예약이 없거나 이미 취소되었습니다.');res.json({message:'예약이 취소되었습니다.'});
}));
app.delete('/api/reservations/:id',wrap(async(req,res)=>{
 const x=await run('DELETE FROM reservations WHERE id=?',[req.params.id]);if(!x.changes)return fail(res,404,'예약을 찾지 못했습니다.');res.json({message:'예약 기록을 삭제했습니다.'});
}));
db.ready.then(() => {
  regions.refresh();
  app.listen(PORT, () => console.log(`전국 음식점 통합 시연 사이트: http://localhost:${PORT}`));
}).catch(err => {
  console.error('데이터베이스 준비 실패:', err);
  process.exitCode = 1;
  db.close();
});
