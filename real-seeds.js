'use strict';
// Public business registration/directory references checked 2026-11-27.
// Only real-world names and addresses; no fabricated merchant or hours.
// These are historical public listings, not proof of current trading or consent to accept reservations.
const by = 'https://place.clariosync.com/region/%EA%B2%BD%EA%B8%B0%EB%8F%84/%EB%82%A8%EC%96%91%EC%A3%BC%EC%8B%9C/%EB%B3%84%EB%82%B4%EB%A9%B4/%EB%A7%9B%EC%A7%91';
const local = 'https://unitbaro.com/gyeonggi/namyangju-si/byeolnae-myeon';
const song = 'https://www.diningcode.com/profile.php?rid=n7OoRjU9QqAV';
const weekHours = (opening,closing,closedDays=[])=>JSON.stringify(Array.from({length:7},(_,i)=>closedDays.includes(i)?{closed:true}:{open:opening,close:closing}));
const songSchedule=JSON.stringify(Array.from({length:7},(_,i)=>i===0?{closed:true}:i===6?{open:'08:00',close:'21:00'}:{open:'10:00',close:'21:00'}));
module.exports = [
 {name:'송산기사식당',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'한식',address:'경기도 남양주시 별내면 송산로 679',place_url:song,schedule:songSchedule,hours_note:'공개 영업시간(다이닝코드) 참조, 최신 영업시간은 매장에 재확인 필요'},
 {name:'한그릇뚝딱 백반뷔페',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'뷔페',address:'경기도 남양주시 별내면 청학로92번길 4, 1층 일부',place_url:local},
 {name:'김밥나라청학점',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'분식',address:'경기도 남양주시 별내면 청학로중앙길 15, 주공프라자 106,107호',place_url:local},
 {name:'미스사이공 청학점',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'동남아 음식',address:'경기도 남양주시 별내면 청학로중앙길 13-23',place_url:by},
 {name:'장원숯불돼지갈비',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'고기·구이',address:'경기도 남양주시 별내면 청학로68번길 5-18, B동 104,105호',place_url:by},
 {name:'동해순대국',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'한식',address:'경기도 남양주시 별내면 청학로 78, 124호',place_url:by},
 {name:'메이플',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'경양식',address:'경기도 남양주시 별내면 송산로 427-1',place_url:by},
 {name:'국수제비',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'한식',address:'경기도 남양주시 별내면 청학로 78, 121호',place_url:by},
 {name:'혼마혼',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'일식',address:'경기도 남양주시 별내면 청학로68번길 9, 1층 일부호',place_url:by},
 {name:'이가네손칼국수손만두',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'한식',address:'경기도 남양주시 별내면 청학로54번길 212, 1층 일부호',place_url:by},
 {name:'국사코',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'한식',address:'경기도 남양주시 별내면 청학로92번길 54, 1층',place_url:local},
 {name:'태능숯불갈비(청학본점)',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'고기·구이',address:'경기도 남양주시 별내면 순화궁로 992-20',place_url:by},
 {name:'베베키즈그릴 남양주 별내점',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'레스토랑',address:'경기도 남양주시 별내면 용암비루개길 66-26',place_url:by},
 {name:'모밀이랑 해장국',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'한식',address:'경기도 남양주시 별내면 송산로 686',place_url:by},
 {name:'김가네참숯갈비',sido:'경기도',sigungu:'남양주시',emd:'별내면',category:'고기·구이',address:'경기도 남양주시 별내면 청학로 115',place_url:by},
 {name:'황금정육식당',sido:'서울특별시',sigungu:'강남구',emd:'역삼동',category:'한식',address:'서울특별시 강남구 테헤란로38길 29, 이원빌딩 1층 102호',place_url:'https://www.foodbus.co.kr/r/p/%ED%99%A9%EA%B8%88%EC%A0%95%EC%9C%A1%EC%8B%9D%EB%8B%B9--00834/'},
 {name:'육전식당 역삼점',sido:'서울특별시',sigungu:'강남구',emd:'역삼동',category:'고기·구이',address:'서울특별시 강남구 테헤란로8길 11-4',place_url:'https://file.han-don.com/event/%ED%95%9C%EB%8F%88%EB%8D%B0%EC%9D%B4%20%EC%B0%B8%EC%97%AC%20%EC%9D%B8%EC%A6%9D%EC%A0%90.pdf'},
 {name:'순남시래기 역삼점',sido:'서울특별시',sigungu:'강남구',emd:'역삼동',category:'한식',address:'서울특별시 강남구 테헤란로34길 5',place_url:'https://map.kakao.com/?q='+encodeURIComponent('순남시래기 역삼점')},
 {name:'1992덮밥&짜글이 의정부점',sido:'경기도',sigungu:'의정부시',emd:'의정부동',category:'한식',address:'경기도 의정부시 호국로1331번길 27, 1층',place_url:'https://statnorth.kr/restaurants/경기/의정부시/1992덮밥-짜글이-의정부점-f279d81f10f5'},
 {name:'청진식당',sido:'경기도',sigungu:'의정부시',emd:'의정부동',category:'한식',address:'경기도 의정부시 신흥로 204, 반도빌딩 1층',place_url:'https://place.clariosync.com/p/814355/%EC%B2%AD%EC%A7%84%EC%8B%9D%EB%8B%B9'},
 {name:'현경',sido:'경기도',sigungu:'의정부시',emd:'의정부동',category:'중식',address:'경기도 의정부시 평화로 555, 1층',place_url:'https://bizsurfing.com/l/104031083/%ED%98%84%EA%B2%BD'},
 {name:'보이브라질',sido:'부산광역시',sigungu:'해운대구',emd:'우동',category:'레스토랑',address:'부산광역시 해운대구 구남로 9, 2층 204,205호',place_url:'https://moggo.co.kr/haeundae/'},
 {name:'핵밥 해운대점',sido:'부산광역시',sigungu:'해운대구',emd:'우동',category:'한식',address:'부산광역시 해운대구 구남로 9, 1층 103호',place_url:'https://moggo.co.kr/haeundae/'},
 {name:'김가국밥',sido:'부산광역시',sigungu:'해운대구',emd:'우동',category:'한식',address:'부산광역시 해운대구 우동1로38번가길 29, 1층',place_url:'https://unitbaro.com/place/3330000-101-2026-00422'},
 {name:'고메스퀘어 별내점',sido:'경기도',sigungu:'남양주시',emd:'별내동',category:'뷔페',address:'경기도 남양주시 별내중앙로 34, 로뎀타워 9층',place_url:'https://map.kakao.com/?q='+encodeURIComponent('고메스퀘어 별내점')},
 {name:'온리고 별내점',sido:'경기도',sigungu:'남양주시',emd:'별내동',category:'레스토랑',address:'경기도 남양주시 별내1로 6, 힐스테이트 1층',place_url:'https://map.kakao.com/?q='+encodeURIComponent('온리고 별내점')}
];
