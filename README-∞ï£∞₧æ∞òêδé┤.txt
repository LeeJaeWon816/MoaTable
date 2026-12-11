모아테이블 — 전국 실제 음식점 탐색 + 영업시간 자동 확인 + 로컬 예약 시연
2026-11-27 / 졸업작품 시연용
====================================================

[1. 프로그램 바로 실행]
1) 전체 ZIP을 압축 해제합니다.
2) VS Code > 파일 > 폴더 열기 > Restaurant-app 선택합니다.
3) 터미널에서 `node server.js` 실행 (node_modules 포함, npm install 불필요)
4) http://localhost:3000 접속 / 관리자 http://localhost:3000/admin.html
5) 경기도 > 남양주시 > 별내면을 선택하여 실제 상호·주소를 확인합니다.

[2. 전국 실제 음식점 검색 설정 — 카카오 키 필요]
- https://developers.kakao.com 에서 앱을 만들고 로컬 API 사용이 가능한 REST API 키를 확인합니다.
- Restaurant-app 폴더에 kakao-key.txt를 생성하고 REST API 키를 한 줄에 입력합니다.
- 서버 재시작 후 검색하면 선택한 지역에 매칭하는 음식점을 카카오 로컬 API로 조회합니다.
- 키가 없거나 인터넷이 막히면 별내면 등 일부 지역의 사전 등록 실제 매장만 표시합니다.
- '전국 검색 가능'은 '전국 모든 음식점이 전부 목록에 저장되어 있음'을 뜻하지 않습니다.
  카카오 API는 호출 단위 결과 수·페이지 수 제한이 있고, 실제 영업 여부도 매장에 확인해야 합니다.
- 전국 시·군·구·읍·면·동 목록은 접속 중 지역 목록 다운로드가 성공해야 완전히 제공됩니다.
  다운로드되지 않는 지역은 UI에서 직접 입력할 수 있습니다.

[3. 영업시간 자동 조회 — 매장 선택 시]
A) 등록된 영업시간이 있으면 그대로 사용합니다. (관리자 변경 가능)
B) 없다면, Google Places API 키가 설정되어 있으면 Google Maps 정규 영업시간을 해당 매장에서 조회합니다.
   Google Places API (New) Text Search 서비스 및 과금 계정 활성화가 필요합니다.
   - Google Cloud Console에서 Places API (New) 활성화
   - Restaurant-app 폴더에 google-places-key.txt 파일 생성 후 API 키 한 줄 입력
   - 또는 GOOGLE_PLACES_API_KEY 환경변수 사용
   - Google 호출은 유료 요금이 발생할 수 있으므로 반드시 예상 사용량과 한도를 확인하십시오.
   - 매장 이름과 주소/위치가 모두 일치하지 않으면 다른 매장으로 보아 시간을 적용하지 않습니다.
   - 라이선스 제한 때문에 Google 영업시간은 데이터베이스에 저장하지 않고 해당 화면 요청 때마다 새로 조회합니다.
C) Google을 사용할 수 없거나 일치하는 결과가 없으면, 좌표가 있는 매장은 OpenStreetMap의 공개 opening_hours를 조회합니다.
   - OSM 데이터는 적을 수 있으며 일부 단순 주간 영업시간 형식만 인식합니다.
   - 지원하지 않는 복잡한 패턴(특별휴일/자정 넘김 등)은 '확인 불가'로 처리합니다.
D) 어느 쪽에서도 조회가 안 되면 임의 시간으로 채우지 않습니다. 관리자에서 실제 매장 확인 후 직접 입력합니다.
- 불러온 영업시간은 시간 선택의 참고용이며 공휴일·임시휴무·브레이크타임 변경 및 예약 접수 여부는 보장하지 않습니다.
- Google Maps 영업시간에는 출처를 표시합니다. OSM © OpenStreetMap contributors (ODbL).

[4. 확인할 시연 흐름]
지역 선택 > 실제 음식점 검색 > 매장 선택(시간 자동 조회 시도) > 날짜 선택 > 시간 선택 >
이름·인원 등록 > 예약내역 확인 > 수정 > 취소 > 관리자에서 시간 확인/직접 입력

[중요]
- 카카오 장소 검색 및 Google Places 영업시간 검색은 API 키와 인터넷 연결이 필요합니다.
- 일부 사전 등록 표본을 제외한 전국 전체 식당 목록/영업시간을 오프라인에서 제공하지 않습니다.
- 이 프로그램의 예약은 로컬 SQLite 시연 데이터일 뿐 실제 음식점에 예약이 전달되지 않습니다.
- `reservations.db`에는 예약 정보가 있으니 기존 파일을 백업하고 덮어쓰기 전 주의하세요.
- `kakao-key.txt`, `google-places-key.txt` 및 reservations.db는 제출 ZIP, GitHub에 포함하지 마세요.
- 관리자 화면은 로그인 기능이 없어서 외부 공개 서버에 배포하면 안 됩니다.

[데이터 및 문서 출처]
- https://developers.kakao.com/docs/ko/local/dev-guide
- https://developers.google.com/maps/documentation/places/web-service/text-search
- https://developers.google.com/maps/documentation/places/web-service/policies
- https://wiki.openstreetmap.org/wiki/Key:opening_hours
- https://www.openstreetmap.org/copyright
- 사전 등록 실제 음식점의 공개 상호·주소 자료는 real-seeds.js 및 이전 안내 파일 참조
