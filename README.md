# Zô Chơi

Web game nhỏ, cài được lên màn hình chính, chơi được khi mất mạng. Cần Node 24.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm ci` | Cài thư viện |
| `npm run dev` | Chạy khi phát triển (có game mẫu) |
| `npm run typecheck` | Kiểm kiểu |
| `npm test` | Test đơn vị |
| `npm run build:all` | Build `dist` (bản chính), `dist-thu` (bản thử), `dist-test` |
| `npm run e2e` | Test trình duyệt, cần `build:all` trước |
| `npm run smoke -- <url>` | Kiểm bản đã triển khai |

Lần đầu chạy e2e: `npx playwright install chromium webkit`. Thử như trên Cloudflare: `npm run build` rồi `npx wrangler dev`.

## Thêm game

Đặt game ở `src/games/<id>/` theo mục [Hợp đồng cho game module](docs/superpowers/plans/2026-12-29-00-khung.md#hợp-đồng-cho-game-module), mẫu ở `src/games/mau/`. Đăng ký vào `candidates` trong `src/games.ts`. Game qua cổng máy thật mới chuyển sang `released`.

## Phát hành

- Bản thử (worker `zochoi-thu`): tự động khi push vào `main` và CI đạt.
- Bản chính (worker `zochoi`): chạy tay workflow `release` trên `main`. Workflow dừng nếu `released` còn trống.

## Secret và biến trên GitHub

Đặt ở Settings, Secrets and variables, Actions.

| Tên | Loại | Giá trị |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | secret | Token có quyền sửa Workers |
| `CLOUDFLARE_ACCOUNT_ID` | secret | ID tài khoản Cloudflare |
| `SITE_URL_THU` | biến | Địa chỉ bản thử, không có `/` ở cuối |
| `SITE_URL` | biến | Địa chỉ bản chính, không có `/` ở cuối |
