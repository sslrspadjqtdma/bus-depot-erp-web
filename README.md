# 버스 차고지 ERP (프론트엔드)

대구 시내버스 공공데이터(TAGO)와 가상 차고지 운영 데이터를 연결한 미니 ERP입니다.

## 화면

### 대시보드 `/`
오늘 배차·운행 중·정비중·재고 부족 KPI, 부품 재고 막대그래프, 노선별 운행 대수, 기사 현황과 차량별 배차표, 조치 목록. 60초마다 새로고침.

![](docs/dashboard.png)

### 배차 `/assignments`
오늘 배차 표와 추가 폼. 입력이 바뀌면 충돌을 미리 검사(dryRun)하고, 충돌이 있으면 저장할 수 없습니다.

![](docs/assignments.png)

### 지도 `/map`
실시간 버스 위치(5분 간격 수집). 노선별 색·표시/숨김, ERP 연결 버스만 보기.

![](docs/map.png)

### 정비 `/maintenance`
정비 등록, 완료 시 사용 부품 입력 → 재고 자동 출고.

![](docs/maintenance.png)

### 재고 `/maintenance`
부품 재고(안전재고 미달은 빨간색), 입고 처리, 최근 입출고 10건.

![](docs/inventory.png)

### 주차장 `/parking`
구역·출구 순서별 배치도. 자동 배치 미리보기 후 적용.

![](docs/parking.png)

## 기술

React (Vite) · react-router · react-leaflet · Google Apps Script · Google Sheets

## 데이터 구분

| 구분 | 항목 |
|---|---|
| 공공데이터 (TAGO) | 버스 위치, 노선 |
| 가상 데이터 | 호차, 기사, 배차, 정비, 재고 |

실제 차량번호는 전부 가렸습니다.

## 실행

```bash
npm install
echo "VITE_API_URL=<Apps Script 웹앱 URL>" > .env
npm run dev
```

## 백엔드

https://github.com/sslrspadjqtdma/bus-depot-erp-api

> 참고: CORS 때문에 API는 `{URL}?path=리소스` 형식으로 호출합니다. POST는 `Content-Type: text/plain`으로 보냅니다.
