'use strict';
// Live lookup requires the app owner's Kakao REST API key; never send that key to the browser.
// No invented restaurant names. Local records are public listings and need re-verification.
const fs=require('fs');const path=require('path');
let apiKey=(process.env.KAKAO_REST_API_KEY||'').trim();
if(!apiKey){
 try {apiKey=fs.readFileSync(path.join(__dirname,'kakao-key.txt'),'utf8').trim().replace(/^\uFEFF/,'');} catch {}
}
if (apiKey.startsWith('여기에')||apiKey.startsWith('#')) apiKey='';
const cache=new Map();
const resultCache=new Map();
const regionAlias={'서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종','경기도':'경기','강원특별자치도':'강원','충청북도':'충북','충청남도':'충남','전북특별자치도':'전북','전라북도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주'};
const compact=x=>String(x||'').replace(/\s+/g,'').replace(/특별자치도|특별자치시|특별시|광역시/g,'');
function keep(obj){cache.set(obj.key,{value:obj,expires:Date.now()+10*60*1000});return obj}
function getCached(id){const item=cache.get(id);return item&&item.expires>Date.now()?item.value:null}
function mappedPlace(p){return keep({key:'kakao:'+p.id,external_id:p.id,source:'kakao',name:p.place_name,address:p.road_address_name||p.address_name,phone:p.phone||'',category:p.category_name?.split('>').at(-1)?.trim()||'음식점',place_url:p.place_url, schedule:null,raw_hours:'',lat:Number(p.y),lon:Number(p.x),demo:false})}
async function call(endpoint,params){
 const u=new URL('https://dapi.kakao.com/v2/local/search/'+endpoint+'.json');
 for(const [k,v] of Object.entries(params)) if(v!==null && v!==undefined && v!=='')u.searchParams.set(k,String(v));
 const r=await fetch(u,{headers:{Authorization:'KakaoAK '+apiKey},signal:AbortSignal.timeout(8000)});
 if(!r.ok){if(r.status===401||r.status===403)throw Error('카카오 API 키가 올바르지 않거나 장소 검색 권한이 없습니다.');throw Error('카카오 장소 API HTTP '+r.status)}
 const data=await r.json();return data.documents||[];
}
function regionMatches(p,sido,city,town){
 const address=[p.address_name,p.road_address_name].filter(Boolean).join(' ');
 if(!address) return false;
 const provinceVariants=[sido,regionAlias[sido]].filter(Boolean);
 return provinceVariants.some(x=>address.includes(x))&&compact(address).includes(compact(city))&&compact(address).includes(compact(town));
}
const matchTerm=(p,term)=>!term||[p.place_name,p.category_name].some(s=>String(s||'').toLowerCase().includes(term.toLowerCase()));
async function find(sido,city,emd,keyword=''){
 if(!apiKey)return {provider:'local',places:[],warning:'카카오 REST API 키가 설정되지 않았습니다. 공개 자료 기반으로 미리 등록된 실제 매장만 표시합니다. 전국 실시간 검색에는 카카오 키와 인터넷이 필요합니다.'};
 const requestKey=[sido,city,emd,keyword].join('|');
 const hit=resultCache.get(requestKey);if(hit&&hit.expires>Date.now())return hit.value;
 const region=[sido,city,emd].join(' ').trim();
 const candidateQueries=keyword ? [region+' '+keyword,region+' 음식점 '+keyword] : [region+' 음식점',region+' 한식',region+' 뷔페',region+' 레스토랑'];
 const jobs=candidateQueries.map(q=>call('keyword',{query:q,category_group_code:'FD6',size:15,page:1}));
 // Address geocoding is a backup way to discover the area's businesses.
 jobs.push((async()=>{
   const a=await call('address',{query:region,size:1});const geo=a[0];
   if(!geo?.x||!geo?.y)return [];
   const result=[];
   for(let page=1;page<=2;page++)result.push(...await call('category',{category_group_code:'FD6',x:geo.x,y:geo.y,radius:7000,sort:'distance',size:15,page}));
   return result;
 })());
 const values=await Promise.allSettled(jobs);const success=values.filter(x=>x.status==='fulfilled');
 if(!success.length)throw Error(values[0]?.reason?.message||'카카오 장소 검색 서비스 연결 오류');
 const all=success.flatMap(x=>x.value),uniq=new Map();
 for(const p of all){if(!p?.id||!regionMatches(p,sido,city,emd)||!matchTerm(p,keyword)||uniq.has(p.id))continue;uniq.set(p.id,mappedPlace(p))}
 const errorCount=values.length-success.length;
 const result={provider:'kakao',places:[...uniq.values()].slice(0,70),warning:errorCount?'일부 검색 요청이 실패해 결과가 적을 수 있습니다.':''};
 resultCache.set(requestKey,{value:result,expires:Date.now()+3*60*1000});return result;
}

// Resolve a known restaurant's coordinates on demand so registry records without
// coordinates can use the public OSM opening_hours lookup. Results stay in memory;
// don't write Kakao lookup data to the local DB.
const coordinateCache=new Map();
const normPlace=s=>String(s||'').toLowerCase().replace(/[^가-힣a-z0-9]/g,'');
function roadKey(text) {
  // Exact Korean road name and street number (e.g. 청학로 115).
  const m=String(text||'').match(/([가-힣0-9]+(?:대로|로|길)(?:\d+번길)?)\s+(\d+(?:-\d+)?)(?=\D|$)/);
  return m?normPlace(m[1])+':'+m[2]:'';
}
function sameAddress(a,b){
  const k=roadKey(a);
  return !!k && k===roadKey(b);
}
function sameName(a,b){
  const x=normPlace(a),y=normPlace(b);
  return !!x&&!!y&&(x===y||(x.length>=6&&y.includes(x))||(y.length>=6&&x.includes(y)));
}
async function resolveCoordinates(store){
  if(!apiKey)return {found:false,reason:'카카오 REST API 키가 설정되지 않았습니다.'};
  if(!store?.address)return {found:false,reason:'등록된 매장 주소가 없습니다.'};
  const key=store.name+'|'+store.address;
  const hit=coordinateCache.get(key);
  if(hit&&hit.expires>Date.now())return hit.value;
  const requests=[
    [store.name,store.sigungu,store.emd].filter(Boolean).join(' '),
    [store.name,store.address].filter(Boolean).join(' ')
  ];
  const responses=await Promise.allSettled([...new Set(requests)].map(query=>call('keyword',{query,category_group_code:'FD6',size:15,page:1})));
  let selected=null;
  for(const x of responses){
    if(x.status!=='fulfilled')continue;
    selected=x.value.find(p=>sameName(store.name,p.place_name) &&
      [p.road_address_name,p.address_name].some(addr=>sameAddress(store.address,addr)) &&
      Number.isFinite(Number(p.y))&&Number.isFinite(Number(p.x)));
    if(selected)break;
  }
  if(!selected){
    // Address geocoding is only a building location, not proof the shop is there.
    // The later OSM lookup independently verifies the shop's name nearby.
    try{
      const addresses=await call('address',{query:store.address,size:10});
      const address=addresses.find(a=>[a.road_address?.address_name,a.address_name].some(ad=>sameAddress(store.address,ad)) && Number.isFinite(Number(a.y))&&Number.isFinite(Number(a.x)));
      if(address)selected=address;
    }catch(e){
      if(responses.every(x=>x.status==='rejected'))throw e;
    }
  }
  const value=selected?{found:true,lat:Number(selected.y),lon:Number(selected.x),source:'Kakao Local'}:
    {found:false,reason:responses.every(x=>x.status==='rejected')?
      '카카오 장소 검색 요청이 모두 실패했습니다. 네트워크 또는 API 권한을 확인해 주세요.':
      '해당 매장과 주소가 일치하는 좌표를 찾지 못했습니다.'};
  coordinateCache.set(key,{value,expires:Date.now()+15*60*1000});
  return value;
}

module.exports={resolveCoordinates,find,getCached,provider:apiKey?'kakao':'local',hasKey:!!apiKey};
