'use strict';
const $=id=>document.getElementById(id);
const admin=document.body.dataset.page==='admin';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const say=(s)=>alert(s);
const safeUrl=u=>/^https?:\/\//i.test(String(u||''))?esc(u):'';
const currentLocation=()=>({sido:$('sido')?.value||'',sigungu:$('sigungu')?.value==='__custom__'?$('manual-city').value.trim():$('sigungu')?.value||'',emd:$('emd')?.value==='__custom__'?$('manual-emd').value.trim():$('emd')?.value||''});
function setManual(){const city=$('sigungu').value==='__custom__',town=$('emd').value==='__custom__';$('manual-city-label').hidden=!city;$('manual-emd-label').hidden=!town;$('find-btn').disabled=!Object.values(currentLocation()).every(Boolean)}
async function api(url,opts={}){const r=await fetch(url,opts);let data={};try{data=await r.json()}catch{}if(!r.ok)throw Error(data.message||'서버 요청이 실패했습니다.');return data}
const json=(method,body)=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
let allStores=[],reservations=[],regions={},picked=null,chosenTime='',editingId=null;
function showStatus(str,warning=false){const e=$('system-info');if(e){e.textContent=str;e.classList.toggle('warning',warning)}}
function setOptions(sel,values,placeholder){sel.innerHTML=`<option value="">${esc(placeholder)}</option>`+values.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');sel.disabled=!values.length}
function selectStep(i){document.querySelectorAll('.step').forEach((x,n)=>x.classList.toggle('active',n<=i))}
async function regionInit(){
 try{const data=await api('/api/regions');regions=data.regions;setOptions($('sido'),Object.keys(regions),'시·도 선택');
 const limited=data.mode!=='nationwide';
 const status=await api('/api/status').catch(()=>({apiKeyConfigured:false,googleHoursConfigured:false}));
 const coverage=status.apiKeyConfigured?'카카오 API 키 설정됨: 전국 실제 장소 검색 가능(인터넷 필요, 검색 결과는 일부)':'카카오 API 키 없음: 미리 등록된 일부 실제 매장만 표시';
 const hoursState=status.googleHoursConfigured?'Google 영업시간 조회 키 설정됨':'영업시간은 공개 OSM 정보 또는 관리자 설정(별도 Google 키 필요)';
 const exhibitionNote=status.exhibitionFallbackEnabled?' · 전시 모드: 미확인 매장은 시연용 운영시간 사용':'';
 showStatus((limited?'⚠️ 행정구역 목록 일부만 제공 · ':'✓ 지역 목록 준비 · ')+coverage+' · '+hoursState+exhibitionNote,limited||!status.apiKeyConfigured);
 const manual=sel=>{sel.insertAdjacentHTML('beforeend','<option value="__custom__">목록에 없음 · 직접 입력</option>');sel.disabled=false};
 $('sido').addEventListener('change',()=>{setOptions($('sigungu'),Object.keys(regions[$('sido').value]||{}),'시·군·구 선택');if($('sido').value)manual($('sigungu'));setOptions($('emd'),[],'읍·면·동 선택');$('manual-city').value='';$('manual-emd').value='';setManual();resetPlaces()});
 $('sigungu').addEventListener('change',()=>{setOptions($('emd'),$('sigungu').value==='__custom__'?[]:regions[$('sido').value]?.[$('sigungu').value]||[],'읍·면·동 선택');if($('sigungu').value)manual($('emd'));if($('sigungu').value==='__custom__')$('emd').value='__custom__';$('manual-emd').value='';setManual();resetPlaces()});
 $('emd').addEventListener('change',()=>{setManual();resetPlaces()});
 $('manual-city').addEventListener('input',setManual);$('manual-emd').addEventListener('input',setManual);
 $('find-btn').addEventListener('click',searchPlaces);
 }catch(e){showStatus('지역 목록을 불러오지 못했습니다: '+e.message,true)}
}
function resetPlaces(){selectionTicket++;availabilityTicket++;picked=null;chosenTime='';$('place-list').innerHTML='<div class="placeholder">음식점을 검색해 주세요.</div>';$('result-count').textContent='0곳';$('result-caption').textContent='선택한 지역의 음식점이 나타납니다.';resetBooking()}
function resetBooking(){if(!picked)$('picked-place').textContent='음식점을 고르면 날짜와 시간을 선택할 수 있어요.';$('date').disabled=!picked;$('name').disabled=!picked;$('people').disabled=!picked;$('book-btn').disabled=true;$('times').innerHTML='<div class="no-times">음식점과 날짜를 먼저 선택해 주세요.</div>'}
async function searchPlaces(){
 const region=currentLocation();const q=new URLSearchParams({...region,keyword:$('keyword').value.trim()});
 $('find-btn').disabled=true;$('find-btn').textContent='검색 중…';$('place-list').innerHTML='<div class="placeholder">해당 지역의 음식점을 검색하고 있습니다…</div>';selectStep(1);
 try{const data=await api('/api/places?'+q);const list=data.places;
  $('result-count').textContent=list.length+'곳';$('result-caption').textContent=[q.get('sido'),q.get('sigungu'),q.get('emd')].join(' ')+'의 검색 결과';
  $('search-disclaimer').textContent=data.warning||'공개 장소 데이터 기반 실제 상호·주소를 표시합니다. 운영·영업시간은 변경될 수 있습니다. 예약은 매장에 전송되지 않습니다.';
  $('place-list').innerHTML=list.length?list.map((p,i)=>`<button type="button" class="place-card" data-place="${i}" aria-label="${esc(p.name)} 선택"><div class="place-top"><span class="tag ${p.demo?'demo':''}">${esc(p.category||'음식점')}</span><span class="tag ${p.schedule?'confirmed':''}">${p.schedule?'등록된 영업시간':'조회 실패 시 시연 시간 제공'}</span></div><h3>${esc(p.name)}</h3><p>${esc(p.address||'주소 정보 없음')}</p><div class="hours ${p.schedule?'':'unset'}">${p.schedule?'● 시간 선택 가능':'⌕ 선택 시 영업시간 자동 조회'}</div></button>`).join(''):'<div class="placeholder"><strong>검색 결과가 없어요</strong><p>검색어를 지우고 다시 검색해 보세요. 인터넷이 차단되거나 카카오 API 키가 없다면 등록된 일부 실제 매장만 표시됩니다.</p></div>';
  $('place-list').onclick=e=>{const btn=e.target.closest('[data-place]');if(btn)choosePlace(list[Number(btn.dataset.place)],btn)};
 }catch(e){$('place-list').innerHTML=`<div class="placeholder">${esc(e.message)}</div>`;say(e.message)}finally{$('find-btn').disabled=false;$('find-btn').innerHTML='음식점 찾기 <span>→</span>'}
}
// On selection immediately show today's reservation time choices. No admin step required.
let selectionTicket=0,availabilityTicket=0;
async function choosePlace(place,btn){
 const ticket=++selectionTicket;
 try{
  let p=place;
  if(typeof p.id!=='number')p=await api('/api/restaurants/import',json('POST',{key:p.key,...currentLocation()}));
  if(ticket!==selectionTicket)return;
  picked=p;chosenTime='';
  document.querySelectorAll('.place-card').forEach(x=>x.classList.remove('chosen'));btn.classList.add('chosen');
  $('date').disabled=false;$('name').disabled=false;$('people').disabled=false;$('date').min=today();$('date').value=today();
  $('book-btn').disabled=true;selectStep(2);
  $('times').innerHTML='<div class="no-times">실제 영업시간과 예약 가능한 시간을 확인하고 있습니다…</div>';
  $('picked-place').innerHTML=`<strong>${esc(p.name)}</strong><span>${esc(p.address||'주소 미등록')}</span>`;
  $('booking-panel').scrollIntoView({behavior:'smooth',block:'nearest'});
  await loadAvailability(p.id,$('date').value,$('times'));
 }catch(err){if(ticket===selectionTicket){$('times').textContent='매장 선택 오류: '+err.message;say(err.message)}}
}
function displayAttribution(data){
 if(!picked||!$('picked-place'))return;
 const store=data.restaurant||picked;
 const fromGoogle=data.hoursSource==='Google Maps';
 const credit=data.exhibitionFallback ? '<span class="hours-credit" style="color:#b13c1e;font-weight:700">⚠ 전시용 임시 운영시간 · 실제 영업시간 아님</span>':
 fromGoogle ? `<span class="hours-credit google-credit">영업시간 출처: <a translate="no" href="${safeUrl(data.hoursUrl||'https://www.google.com/maps')}" target="_blank" rel="noopener noreferrer">Google Maps</a> · 정규 영업시간 기준</span>`:
 data.hoursSource==='OpenStreetMap'?`<span class="hours-credit">출처: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></span>`:
 data.hoursSource?`<span class="hours-credit">영업시간: ${esc(data.hoursSource)}</span>`:'';
 $('picked-place').innerHTML=`<strong>${esc(store.name)}</strong><span>${esc(store.address||'주소 미등록')}</span>${credit}<span class="muted" style="font-size:12px">※ 실제 매장의 좌석·실시간 예약 상황은 연동되지 않습니다.</span>`;
}
async function loadAvailability(id,date,element,exclude=0){
 if(!date){element.innerHTML='<div class="no-times">날짜를 선택해 주세요.</div>';return []}
 const ticket=++availabilityTicket;
 const data=await api(`/api/availability?restaurant_id=${id}&date=${date}&exclude_id=${exclude}`);
 if(ticket!==availabilityTicket || (!admin && (picked?.id!==id || $('date').value!==date)))return [];
 if(!admin){picked={...picked,schedule:data.restaurant.schedule};displayAttribution(data)}
 if(!data.hoursFound){element.innerHTML=`<div class="no-times">${esc(data.warning||'이 음식점의 영업시간이 확인되지 않았습니다.')}<p>관리자에서 확인 후 수동 설정할 수 있습니다.</p></div>`;return []}
 if(!data.times.length){element.innerHTML='<div class="no-times">해당 날짜에 시연 예약 가능한 시간이 없습니다. 휴무일이나 영업 종료 시간일 수 있어요.</div>';return []}
 element.innerHTML=`<div class="hours-schedule-note">${data.exhibitionFallback?'<strong style="color:#b13c1e">⚠ 실제 영업시간을 찾지 못하여 임시 시연 시간을 사용합니다. 실제 매장에서 예약할 수 있는 시간이라는 뜻이 아닙니다.</strong><br>':''}${esc(data.hoursSource||'등록된 영업시간')} 기준 · 식사 60분 · 30분 간격 · 동일 시간대 최대 5팀(시연 설정)<br>자정 이후 시간은 실제 달력 날짜 기준입니다. 공휴일·임시휴무는 매장 확인이 필요합니다. 실제 음식점으로 예약이 전달되지 않습니다.</div>`+
  data.times.map(t=>`<button type="button" class="time-slot" data-time="${esc(t.time)}" ${t.available?'':'disabled'} title="시연 예약 잔여 ${t.remaining}팀">${esc(t.time)}</button>`).join('');
 return data.times;
}
function historyRow(r){const cancelled=['예약취소','취소','cancelled'].includes(r.status);return `<div class="reservation-row"><div><span class="pill ${cancelled?'cancelled':''}">${cancelled?'시연 예약 취소':'시연 예약 등록'}</span><h3>${esc(r.restaurant_name)}</h3><p>예약 #${Number(r.id)} · ${esc(r.name)} · 👥 ${Number(r.people)}명<br>📅 ${esc(r.date)} ${esc(r.time)} ${r.sido?'· '+esc([r.sido,r.sigungu,r.emd].filter(Boolean).join(' ')):''}</p></div><div class="action-row"><button class="small-btn" data-action="edit" data-id="${Number(r.id)}" ${cancelled?'disabled':''}>수정</button><button class="small-btn" data-action="cancel" data-id="${Number(r.id)}" ${cancelled?'disabled':''}>취소</button><button class="small-btn danger" data-action="delete" data-id="${Number(r.id)}">삭제</button></div></div>`}
function renderReservations(){if(!$('reservation-list'))return;const search=($('search-history')?.value||'').trim().toLowerCase(),filter=$('filter-history')?.value||'all';const matched=reservations.filter(r=>{const canceled=['예약취소','취소','cancelled'].includes(r.status);return (!search||(r.name+' '+r.restaurant_name).toLowerCase().includes(search))&&(filter==='all'||(filter==='cancelled'&&canceled)||(filter==='active'&&!canceled))});$('reservation-count').textContent=reservations.length+'건';$('reservation-list').innerHTML=matched.length?matched.map(historyRow).join(''):'<div class="placeholder">표시할 예약 내역이 없습니다.</div>'}
async function refreshReservations(){reservations=await api('/api/reservations');renderReservations();if(admin)renderStats()}
async function refreshStores(){allStores=await api('/api/restaurants')}
function closeEdit(){editingId=null;$('edit-modal').hidden=true}
async function openEdit(id){const r=reservations.find(x=>Number(x.id)===Number(id));if(!r)return;
 editingId=Number(id);if(!allStores.length)await refreshStores();
 const selected=String(r.restaurant_id);$('edit-restaurant').innerHTML=allStores.map(s=>`<option value="${Number(s.id)}" ${String(s.id)===selected?'selected':''}>${esc(s.name)}${s.schedule?'':' [시간 미등록]'}</option>`).join('');
 $('edit-name').value=r.name;$('edit-date').min=today();$('edit-date').value=r.date>today()?r.date:today();$('edit-people').value=r.people;await editTimes(r.time);$('edit-modal').hidden=false;
}
async function editTimes(previous=''){const id=$('edit-restaurant').value,date=$('edit-date').value;const sel=$('edit-time');sel.innerHTML='<option value="">시간 확인 중…</option>';if(!id||!date)return;
 try{const av=await api(`/api/availability?restaurant_id=${id}&date=${date}&exclude_id=${editingId||0}`);const options=av.times.filter(t=>t.available);sel.innerHTML=options.length?options.map(t=>`<option value="${esc(t.time)}" ${t.time===previous?'selected':''}>${esc(t.time)} (${t.remaining}팀 남음)</option>`).join(''):'<option value="">예약 가능한 시간이 없음</option>'}catch(e){sel.innerHTML='<option value="">시간 조회 실패</option>'}}
async function onHistoryClick(e){const btn=e.target.closest('button[data-action]');if(!btn)return;const id=Number(btn.dataset.id),kind=btn.dataset.action;
 if(kind==='edit'){try{await openEdit(id)}catch(err){say(err.message)}return}
 if(!confirm(kind==='cancel'?'이 예약을 취소할까요?':'예약 기록을 완전히 삭제할까요?'))return;
 try{const path=kind==='cancel'?`/api/reservations/${id}/cancel`:`/api/reservations/${id}`;const r=await api(path,{method:kind==='cancel'?'PATCH':'DELETE'});say(r.message);await refreshReservations()}catch(err){say(err.message)}
}
function historyInit(){
 $('search-history')?.addEventListener('input',renderReservations);$('filter-history')?.addEventListener('change',renderReservations);
 $('reservation-list')?.addEventListener('click',onHistoryClick);
 $('edit-close').onclick=closeEdit;$('edit-cancel').onclick=closeEdit;$('edit-modal').addEventListener('click',e=>{if(e.target.id==='edit-modal')closeEdit()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeEdit()});
 $('edit-restaurant').addEventListener('change',()=>editTimes());$('edit-date').addEventListener('change',()=>editTimes());
 $('edit-form').addEventListener('submit',async e=>{e.preventDefault();try{const data={restaurant_id:Number($('edit-restaurant').value),name:$('edit-name').value.trim(),date:$('edit-date').value,time:$('edit-time').value,people:Number($('edit-people').value)};const r=await api('/api/reservations/'+editingId,json('PUT',data));closeEdit();say(r.message);await refreshReservations()}catch(err){say(err.message)}});
}
async function homeInit(){
 await regionInit();$('date').min=today();
 $('date').addEventListener('change',async()=>{
  chosenTime='';$('book-btn').disabled=true;
  if(!picked)return;
  $('times').innerHTML='<div class="no-times">해당 날짜의 예약 시간을 계산하고 있습니다…</div>';
  try{await loadAvailability(picked.id,$('date').value,$('times'))}catch(e){$('times').textContent='시간 조회 오류: '+e.message}
 });
 $('times').addEventListener('click',e=>{
  const btn=e.target.closest('button[data-time]');if(!btn||btn.disabled)return;
  chosenTime=btn.dataset.time;document.querySelectorAll('.time-slot').forEach(x=>x.classList.toggle('selected',x===btn));$('book-btn').disabled=false;
 });
 $('booking-form').addEventListener('submit',async e=>{
  e.preventDefault();if(!picked||!chosenTime)return;
  const body={restaurant_id:picked.id,name:$('name').value.trim(),date:$('date').value,time:chosenTime,people:Number($('people').value)};
  try{const r=await api('/api/reservations',json('POST',body));say(r.message);$('name').value='';chosenTime='';$('book-btn').disabled=true;await loadAvailability(picked.id,$('date').value,$('times'));await refreshReservations();$('reservation-list').scrollIntoView({behavior:'smooth',block:'nearest'})}catch(err){say(err.message)}
 });
}
const names=['일','월','화','수','목','금','토'];
// Google Places 결과는 관리자 화면에 즉시 미리보기만 반영합니다.
// API 약관상 Google 제공 영업시간은 DB에 자동 영구 저장하지 않습니다.
let hoursPreview=null;
function renderStats(){if(!admin)return;$('stat-places').textContent=allStores.length;$('stat-reservations').textContent=reservations.length;$('stat-active').textContent=reservations.filter(x=>!['예약취소','취소','cancelled'].includes(x.status)).length;$('stat-unset').textContent=allStores.filter(s=>!s.schedule).length;}
function normal24(input){
 const raw=String(input.value||'').trim();
 if(!raw){input.classList.remove('invalid-hour');return '';}
 const matched=raw.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
 if(!matched){input.classList.add('invalid-hour');return null;}
 const result=String(Number(matched[1])).padStart(2,'0')+':'+matched[2];
 input.value=result;input.classList.remove('invalid-hour');return result;
}
function markNextDay(row){
 const open=row.querySelector('.day-open')?.value;
 const close=row.querySelector('.day-close')?.value;
 const isAll=row.querySelector('.day-allDay')?.checked;
 const isClosed=row.querySelector('.day-closed')?.checked;
 const flag=row.querySelector('.next-day-note');
 if(flag)flag.hidden=Boolean(isClosed||isAll||!open||!close||!/^([01]\d|2[0-3]):[0-5]\d$/.test(open)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(close)||close>open);
}
function syncHoursRow(row){
 const isClosed=row.querySelector('.day-closed').checked;
 const isAll=row.querySelector('.day-allDay').checked;
 const inputs=[...row.querySelectorAll('.schedule-clock')];
 row.querySelector('.day-allDay').disabled=isClosed;
 if(isAll&&!isClosed){
  row.querySelector('.day-open').value='00:00';row.querySelector('.day-close').value='00:00';
  row.querySelector('.day-breakStart').value='';row.querySelector('.day-breakEnd').value='';
 } else if(!isClosed){
  const o=row.querySelector('.day-open'),c=row.querySelector('.day-close');
  if(o.value==='00:00'&&c.value==='00:00'){o.value='11:00';c.value='21:00';}
  if(!o.value)o.value='11:00';
  if(!c.value)c.value='21:00';
 }
 inputs.forEach(x=>x.disabled=isClosed||isAll);
 markNextDay(row);
}
function renderHours(){
 const store=allStores.find(x=>x.id===Number($('admin-store').value));
 if(!store){$('schedule-editor').innerHTML='';return;}
 const preview=hoursPreview?.id===store.id?hoursPreview:null;
 const chosenOption=$('admin-store').selectedOptions[0];
 if(preview && chosenOption)chosenOption.textContent=store.name+' · Google 영업시간 미리보기 (미저장)';
 $('schedule-info').textContent=preview?`✓ ${store.name} · Google 조회 결과가 아래 입력칸에 자동 적용되었습니다 (임시 미리보기, DB 미저장). 예약 화면은 Google에서 받은 시간으로 자동 계산합니다. 영구 저장은 매장에 확인한 뒤 이용하세요.`:
 `${store.name} · ${store.address||'주소 미등록'} · ${store.source==='demo'?'가상 시연 매장':'실제 장소 검색 결과 · '+(store.hours_source?('영업시간 출처: '+store.hours_source):'영업시간 자동 조회 또는 관리자 설정 필요')}`;
 const schedule=preview?.schedule||store.schedule||Array.from({length:7},()=>({closed:true}));
 const clock=(cls,value,disabled)=>`<input class="schedule-clock ${cls}" type="text" inputmode="numeric" maxlength="5" autocomplete="off" spellcheck="false" placeholder="HH:MM" title="24시간제 HH:MM (예: 00:00, 14:30, 23:59)" value="${esc(value||'')}" ${disabled?'disabled':''}>`;
 $('schedule-editor').innerHTML='<div class="schedule-row schedule-head"><b>요일</b><b>영업 구분</b><b>개점 (24h)</b><b>폐점 (24h)</b><b>휴게 시작</b><b>휴게 종료</b></div>'+schedule.map((rule,i)=>{
  const closed=!!rule.closed,allDay=!closed&&!!rule.allDay;
  const open=closed?'':allDay?'00:00':(rule.open||'11:00');
  const close=closed?'':allDay?'00:00':(rule.close||'21:00');
  return `<div class="schedule-row" data-day="${i}"><div class="day-name">${names[i]}요일</div>`+
    `<div class="day-switches"><label class="closed-wrap"><input type="checkbox" class="day-closed" ${closed?'checked':''}>휴무</label>`+
    `<label class="all-day-wrap"><input type="checkbox" class="day-allDay" ${allDay?'checked':''} ${closed?'disabled':''}>24시간</label></div>`+
    clock('day-open',open,closed||allDay)+`<div class="close-cell">`+clock('day-close',close,closed||allDay)+`<small class="next-day-note" hidden>익일 종료</small></div>`+
    clock('day-breakStart',closed?'':(rule.breakStart||''),closed||allDay)+clock('day-breakEnd',closed?'':(rule.breakEnd||''),closed||allDay)+'</div>';
 }).join('');
 $('schedule-editor').querySelectorAll('.schedule-row[data-day]').forEach(row=>{
  row.querySelector('.day-closed').addEventListener('change',()=>{
   if(row.querySelector('.day-closed').checked)row.querySelector('.day-allDay').checked=false;
   syncHoursRow(row);
  });
  row.querySelector('.day-allDay').addEventListener('change',()=>syncHoursRow(row));
  row.querySelectorAll('.schedule-clock').forEach(x=>{
   x.addEventListener('blur',()=>{normal24(x);markNextDay(row)});
   x.addEventListener('input',()=>{x.classList.remove('invalid-hour');markNextDay(row)});
  });
  markNextDay(row);
 });
}
// 관리자 자동 조회 버튼: 공개 API 결과를 사용자에게 항상 표시합니다.
function summaryOfWeek(schedule){
 if(!Array.isArray(schedule))return '';
 return schedule.map((d,i)=>`${names[i]}요일 ${d.closed?'휴무':`${d.open}~${d.close}${d.closeNextDay||d.close<=d.open?' (익일 종료)':''}${d.breakStart&&d.breakEnd?` (휴게 ${d.breakStart}~${d.breakEnd})`:''}`}`).join(' / ');
}
async function lookupAdminHours(){
 const id=Number($('admin-store')?.value);
 const button=$('auto-hours'),notice=$('schedule-info');
 if(!Number.isSafeInteger(id)||id<=0){say('먼저 음식점을 선택해 주세요.');return;}
 const store=allStores.find(s=>Number(s.id)===id);
 const oldLabel=button.textContent;
 button.disabled=true;button.textContent='영업시간 조회 중…';
 notice.textContent=`${store?.name||'선택한 음식점'} · 공개 영업시간을 조회하고 있습니다…`;
 try{
  const result=await api(`/api/restaurants/${id}/hours/auto`,{method:'POST'});
  // 요청 도중 음식점 선택을 바꾼 경우 현재 화면을 덮어쓰지 않습니다.
  if(Number($('admin-store').value)!==id)return;
  if(!result.found || !result.restaurant?.schedule){
   renderHours();
   notice.textContent=`${store?.name||'음식점'} · 자동 조회 실패: ${result.message||'공개 영업시간 정보를 찾지 못했습니다.'} 관리자에서 직접 설정할 수 있습니다.`;
   return;
  }
  if(result.source==='Google Maps' && !result.existing){
   // Google 조회 결과를 24시간제 입력폼에 즉시 표시합니다.
   // 이용약관상 Google 영업시간은 DB에 자동 저장하지 않습니다.
   hoursPreview={id,schedule:result.restaurant.schedule,source:'Google Maps'};
   renderHours();
   notice.textContent=`✓ ${store?.name||'음식점'} · Google Maps 조회 성공: 아래 표에 요일별 영업시간이 24시간제로 자동 반영됐습니다 (임시 미리보기, DB 미저장). ${summaryOfWeek(result.restaurant.schedule)}. 실제 예약 시간은 고객 화면에서 자동 계산됩니다.`;
   return;
  }
  hoursPreview=null;
  await refreshStores();
  renderHours();renderStats();
  notice.textContent=`✓ ${store?.name||'음식점'} · ${result.existing?'이미 등록된 영업시간이 있습니다':'영업시간 자동 조회 성공'} (${result.source||'등록 정보'}). ${summaryOfWeek(result.restaurant.schedule)}`;
 }catch(error){
  if(Number($('admin-store').value)===id){
   renderHours();
   notice.textContent=`${store?.name||'음식점'} · 조회 요청 오류: ${error.message}. 서버 연결과 API 설정을 확인해 주세요.`;
  }
 }finally{
  button.disabled=false;button.textContent=oldLabel;
 }
}
// Admin-only discovery: manage real places without first visiting customer booking.
let adminSearchItems=[];
let adminSearchLocation=null;
function adminLocation(){
 const city=$('admin-sigungu').value==='__custom__' ? $('admin-custom-city').value.trim() : $('admin-sigungu').value;
 const town=$('admin-emd').value==='__custom__' ? $('admin-custom-emd').value.trim() : $('admin-emd').value;
 return {sido:$('admin-sido').value,sigungu:city,emd:town};
}
function adminRefreshLocation(){
 const city=$('admin-sigungu').value==='__custom__';
 const town=$('admin-emd').value==='__custom__';
 $('admin-custom-city-label').hidden=!city;
 $('admin-custom-emd-label').hidden=!town;
 $('admin-find').disabled=!Object.values(adminLocation()).every(Boolean);
}
function appendCustomOption(sel){
 sel.insertAdjacentHTML('beforeend','<option value="__custom__">목록에 없음 · 직접 입력</option>');
 sel.disabled=false;
}
async function initAdminRegionSearch(){
 const result=$('admin-search-results');
 try{
  const data=await api('/api/regions');
  const items=data.regions||{};
  setOptions($('admin-sido'),Object.keys(items),'시·도 선택');
  $('admin-sido').addEventListener('change',()=>{
   const city=$('admin-sigungu'),town=$('admin-emd');
   setOptions(city,Object.keys(items[$('admin-sido').value]||{}),'시·군·구 선택');
   if($('admin-sido').value)appendCustomOption(city);
   setOptions(town,[],'읍·면·동 선택');
   $('admin-custom-city').value='';$('admin-custom-emd').value='';adminRefreshLocation();
  });
  $('admin-sigungu').addEventListener('change',()=>{
   const town=$('admin-emd');
   const custom=$('admin-sigungu').value==='__custom__';
   setOptions(town,custom?[]:(items[$('admin-sido').value]?.[$('admin-sigungu').value]||[]),'읍·면·동 선택');
   if($('admin-sigungu').value)appendCustomOption(town);
   if(custom)town.value='__custom__';
   $('admin-custom-emd').value='';adminRefreshLocation();
  });
  $('admin-emd').addEventListener('change',adminRefreshLocation);
  $('admin-custom-city').addEventListener('input',adminRefreshLocation);
  $('admin-custom-emd').addEventListener('input',adminRefreshLocation);
  $('admin-find').addEventListener('click',searchAdminPlaces);
  $('admin-keyword').addEventListener('keydown',e=>{
   if(e.key==='Enter'){e.preventDefault();if(!$('admin-find').disabled)searchAdminPlaces();}
  });
  result.textContent='고객 예약 화면을 거치지 않고, 여기서 실제 음식점을 직접 검색해 추가할 수 있습니다.';
 }catch(e){result.textContent='관리자 지역 목록 조회 실패: '+e.message;}
}
function updateAdminStoreOptions(selectId=null){
 const sel=$('admin-store'),prior=selectId==null?sel.value:String(selectId);
 sel.innerHTML=allStores.length?allStores.map(s=>`<option value="${Number(s.id)}">${esc(s.name)}${s.schedule?'':' · 영업시간 미설정'}</option>`).join(''):'<option value="">등록된 음식점이 없습니다</option>';
 if([...sel.options].some(option=>option.value===prior))sel.value=prior;
}
async function searchAdminPlaces(){
 const place=adminLocation(),term=$('admin-keyword').value.trim();
 const result=$('admin-search-results'),btn=$('admin-find');
 if(!Object.values(place).every(Boolean)){result.textContent='지역을 먼저 선택해 주세요.';return;}
 btn.disabled=true;btn.textContent='검색 중…';result.textContent='선택한 지역의 실제 음식점을 검색하고 있습니다…';
 try{
  const data=await api('/api/places?'+new URLSearchParams({...place,keyword:term}));
  adminSearchLocation=place;
  adminSearchItems=data.places||[];
  const notice=data.warning?`<p>${esc(data.warning)}</p>`:'';
  result.innerHTML=adminSearchItems.length?`<p><strong>${adminSearchItems.length}곳 검색됨</strong> · 관리할 매장을 선택해 주세요.</p>${notice}`+
   adminSearchItems.map((p,i)=>`<div class="admin-result"><div><strong>${esc(p.name)}</strong><span>${esc(p.address||'주소 없음')} · ${esc(p.category||'음식점')} ${p.schedule?'· 시간 등록됨':''}</span></div><button type="button" data-admin-place="${i}">${p.id?'관리 매장 선택':'관리 목록에 추가'}</button></div>`).join(''):
   notice+'<p>검색 결과가 없습니다. 카카오 API 키·인터넷 연결 또는 다른 지역·검색어를 확인해 주세요.</p>';
  result.querySelectorAll('button[data-admin-place]').forEach(button=>button.addEventListener('click',()=>selectAdminPlace(Number(button.dataset.adminPlace),button)));
 }catch(e){result.textContent='음식점 검색 실패: '+e.message;}
 finally{btn.textContent='음식점 검색';adminRefreshLocation();}
}
async function selectAdminPlace(index,button){
 const found=adminSearchItems[index];if(!found)return;
 button.disabled=true;button.textContent='매장 불러오는 중…';
 try{
  const place=typeof found.id==='number'?found:await api('/api/restaurants/import',json('POST',{key:found.key,...adminSearchLocation}));
  await refreshStores();updateAdminStoreOptions(place.id);renderStats();renderHours();
  $('admin-search-results').insertAdjacentHTML('afterbegin',`<p class="admin-selection-note">✓ ${esc(place.name)}을(를) 관리 대상으로 선택했습니다. 아래에서 영업시간을 확인하거나 수정하세요.</p>`);
  $('admin-store').scrollIntoView({behavior:'smooth',block:'center'});
  if(!place.schedule)await lookupAdminHours(); // One selected shop only, not a bulk fetch.
 }catch(e){say('관리 매장 선택 실패: '+e.message);}
 finally{button.disabled=false;button.textContent=typeof found.id==='number'?'관리 매장 선택':'관리 목록에 추가';}
}

async function adminInit(){await refreshStores();renderStats();updateAdminStoreOptions();await initAdminRegionSearch();$('admin-store').addEventListener('change',()=>{hoursPreview=null;updateAdminStoreOptions();renderHours()});renderHours();$('auto-hours').addEventListener('click',lookupAdminHours);$('save-hours').addEventListener('click',async()=>{
 const id=Number($('admin-store').value);
 let invalid=false;
 const schedule=Array.from($('schedule-editor').querySelectorAll('.schedule-row[data-day]')).map(row=>{
  if(row.querySelector('.day-closed').checked)return {closed:true};
  if(row.querySelector('.day-allDay').checked)return {open:'00:00',close:'00:00',allDay:true};
  const open=normal24(row.querySelector('.day-open'));
  const close=normal24(row.querySelector('.day-close'));
  const breakStart=normal24(row.querySelector('.day-breakStart'));
  const breakEnd=normal24(row.querySelector('.day-breakEnd'));
  if(open===null||close===null||!open||!close||breakStart===null||breakEnd===null||(!!breakStart!==!!breakEnd))invalid=true;
  return {open,close,breakStart,breakEnd};
 });
 if(invalid){say('시간은 24시간제 HH:MM으로 입력해 주세요 (예: 00:00, 14:00). 휴게 시작과 종료는 둘 다 입력하거나 둘 다 비워 주세요.');return;}
 if(hoursPreview?.id===id&&hoursPreview.source==='Google Maps'){
  if(!confirm('Google에서 조회한 운영시간은 참고용 정보입니다. 실제 매장 또는 독립 출처로 확인한 시간만 DB에 저장해 주세요. 매장 운영시간을 별도로 확인했나요?'))return;
 }
 try{const r=await api(`/api/restaurants/${id}/schedule`,json('PUT',{schedule}));hoursPreview=null;say(r.message);await refreshStores();updateAdminStoreOptions(id);renderHours();renderStats()}catch(e){say(e.message)}
 });
}
(async()=>{try{historyInit();if(admin)await adminInit();else await homeInit();await refreshReservations()}catch(e){console.error(e);say('초기화 오류: '+e.message)}})();
