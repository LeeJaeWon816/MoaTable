모아테이블 · Google Places 자동 영업시간/시연 예약 개편본 (2026-11-28)

1. 전체 ZIP: 압축 해제 → Restaurant-app 폴더를 VS Code에서 열기 → node server.js
   패치 ZIP: 현재 Restaurant-app 폴더에 파일 덮어쓰기 (reservations.db, node_modules, API 키 파일 유지)
2. 카카오 전국 실제 매장 검색: 기존 kakao-key.txt가 있다면 그대로 유지합니다.
   전체 ZIP으로 새로 시작할 때는 자신의 kakao-key.txt를 새 폴더에 복사해야 합니다.
3. Google Cloud Console에서 결제 계정을 연결하고 Places API (New)를 활성화합니다.
   Google Places API 키를 서버 폴더의 google-places-key.txt에 한 줄로 입력합니다.
   google-places-key.txt.example의 이름을 변경해도 됩니다.
   Google REST 키는 브라우저 JS가 아닌 서버에서 사용합니다. 유출되지 않도록 관리하세요.
   키는 Places API (New)로 제한하고 Google Cloud의 할당량/예산 알림을 설정하세요.
4. 서버 재시작 후 http://localhost:3000 에 접속합니다.
   (관리자 페이지 http://localhost:3000/admin.html)
5. 지역 검색 → 음식점 선택만 하면 오늘 날짜의 예약 가능 시간이 자동 조회됩니다.
   날짜 선택을 변경하면 그 날짜의 예약 시연 슬롯을 다시 계산합니다.
   Google이 정규 영업시간을 반환하지 않으면, 확인 가능한 OSM 자료를 시도합니다.
   모든 외부 조회가 실패하면 임의 시간을 생성하지 않고 관리자 확인을 요구합니다.
6. 예: 11:00~익일 01:00 영업이라면 00:00 예약은 다음 날 날짜에 표시됩니다.
   60분 이용 기준 마지막 예약 시작 시간이 자정 00:00입니다.
7. 관리자 직접 입력 영업시간은 자동 조회보다 우선합니다. 수정하거나 재확인 가능합니다.
8. Google Maps 정보는 별도 데이터베이스에 저장하지 않으며 요청할 때 조회합니다.
   같은 매장에서 날짜를 여러 번 바꾸거나 예약하면 Google Places API 유료 조회가
   반복될 수 있습니다. 무료 제공량/과금 및 할당량 제한을 반드시 확인하세요.
9. 실제 빈 좌석/기존 타 플랫폼 예약은 연동되지 않습니다. 예약은 로컬 SQLite에만 저장되고
   실제 음식점에 전달되지 않습니다. 시간대당 최대 5팀은 시연용 제한입니다.
10. 주의: Google 정규 영업시간만으로는 공휴일·임시휴무·변동 영업시간을 확정할 수 없습니다.
    외부 API 네트워크 및 키/결제 설정에 따라 실패할 수 있습니다.
11. 프로그램과 API 연동키를 공개 업로드하거나 Git 저장소에 포함하지 마세요.

Google API 설명:
https://developers.google.com/maps/documentation/places/web-service/text-search
https://developers.google.com/maps/documentation/places/web-service/usage-and-billing
https://developers.google.com/maps/documentation/places/web-service/policies
