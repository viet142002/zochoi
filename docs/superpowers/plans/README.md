# Các plan của Zô Chơi

Có 9 plan: một plan khung và mỗi game một plan. Chúng đã được soát chéo ngày 29/12/2026. Khi một plan game khác với mục “Hợp đồng cho game module” của [plan khung](2026-12-29-00-khung.md) thì làm theo hợp đồng.

## Thứ tự thực hiện và phụ thuộc

Làm lần lượt từ trên xuống. Cột “Cần xong trước” là phụ thuộc về code; ngoài các phụ thuộc đó, thứ tự game có thể đổi theo góp ý của bạn bè sau khi phát hành bản đầu.

| Thứ tự | Plan | Giai đoạn | Cần xong trước | Tạo ra phần dùng chung |
| --- | --- | --- | --- | --- |
| 1 | [Khung](2026-12-29-00-khung.md) | 1 | | Hợp đồng, tiện ích, `tone()`, công cụ test |
| 2 | [Gộp Số](2026-12-29-01-gop-so.md) | 1 | Khung | |
| 3 | [Dò Mìn](2026-12-29-02-do-min.md) | 2 | Khung | `useGridFocus` |
| 4 | [Tháp Chồng](2026-12-29-03-thap-chong.md) và phát hành bản đầu | 3 | Khung; Gộp Số và Dò Mìn để phát hành | `three-stage`, chunk `three` |
| 5 | [Cờ Caro](2026-12-29-04-co-caro.md) | 4 | Khung, Dò Mìn | |
| 6 | [Sudoku](2026-12-29-05-sudoku.md) | 4 | Khung, Dò Mìn | |
| 7 | [Phá Gạch](2026-12-29-06-pha-gach.md) | 5 | Khung | |
| 8 | [Lướt Làn](2026-12-29-07-luot-lan.md) | 6 | Khung, Tháp Chồng | |
| 9 | [Bi Mê Cung](2026-12-29-08-bi-me-cung.md) | 6 | Khung, Tháp Chồng | |
| 10 | [Rắn Săn Mồi](2026-12-31-09-ran-san-moi.md) | 7 | Khung | |

Theo yêu cầu của chủ dự án, việc phân tích, viết plan và review dùng Opus 5.6; việc triển khai dùng Sonnet 5.6.

## Quy tắc phát hành

1. Game mới vào mảng `candidates` của `src/games.ts` khi qua test tự động. Nó chỉ có ở bản test và bản thử `zochoi-thu`.
2. Chủ dự án thử trên iPhone và Android thật, kết quả ghi vào `docs/superpowers/review/<id>-may-that.md`.
3. Chủ dự án xác nhận đạt thì một commit riêng chuyển game sang `released`.
4. Chủ dự án tự chạy `release.yml`. Bản chính chỉ chứa game trong `released`.

Bản thử và bản chính là hai địa chỉ nên dữ liệu tách nhau. File xuất từ bản thử mà có game chưa phát hành thì bản chính sẽ từ chối và báo “File đến từ bản mới hơn”.

## Các điểm dừng chờ chủ dự án

| Khi nào | Chủ dự án cần làm |
| --- | --- |
| Trước Task 2 của Khung | Duyệt bảng quyết định bên dưới, ít nhất là phần Chung |
| Khung, Task 13 | Tạo repo GitHub và token Cloudflare, đặt hai secret và hai biến, đồng ý đẩy code |
| Khung, Task 14 | Thử khung trên hai máy, gồm chuyển kỷ lục từ Safari sang web đã cài và vuốt từ sát mép |
| Gộp Số, Task 7 | Cho đẩy code, chạy cổng chung, đo độ dài ván mức Dễ |
| Dò Mìn, Task 6 | Cho đẩy code, chạy cổng chung, chơi hết mức Khó |
| Tháp Chồng, Task 6 | Cho đẩy code, chạy cổng chung và cổng 3D, mượn thêm một máy Android tầm thấp, khóa thông số, chốt tên miền, chạy `release.yml` |
| Trước Cờ Caro | Ít nhất 5 người bạn đã chơi bản đầu và góp ý (đề xuất trong spec); quyết định có đổi thứ tự game không |
| Cờ Caro, Task 6 | Cho đẩy code, chơi 5 ván mỗi mức, khóa thông số, phát hành |
| Sudoku, Task 7 | Cho đẩy code, chơi một đề mỗi mức, khóa bộ đề, phát hành |
| Phá Gạch, Task 5 | Cho đẩy code, đo fps 60 giây trên hai máy; quyết định engine nếu Canvas 2D không đạt |
| Phá Gạch, Task 7 | Chạy cổng chung, khóa thông số, phát hành |
| Lướt Làn, Task 6 | Cho đẩy code, chạy cổng chung và cổng 3D, chơi 10 ván mỗi mức, khóa thông số, phát hành |
| Bi Mê Cung, Task 7 | Cho đẩy code, thử cảm biến nghiêng trên hai máy, khóa thông số, phát hành |

## Quyết định chủ dự án cần duyệt

Cột “Đang chọn” là điều các plan sẽ làm nếu chủ dự án không đổi. Mục có dấu (!) nên trả lời trước khi bắt đầu, vì khác với spec hoặc khó đổi về sau.

### Chung

| Vấn đề | Đang chọn | Nếu muốn đổi |
| --- | --- | --- |
| (!) Tên miền | Chưa chốt; bản thử dùng `workers.dev` | Phải chốt trước lần phát hành đầu tiên. Đổi sau đó thì mọi người phải xuất và nhập lại dữ liệu |
| (!) Âm thanh | Âm ngắn tạo bằng code, không nhạc nền. Spec đề xuất file CC0 | Thay bảng `SOUNDS` của từng game bằng file `.mp3` |
| Âm của ba game bàn ô | Dò Mìn, Cờ Caro, Sudoku không có âm ở bản đầu | Thêm bảng `SOUNDS` |
| (!) Các trường khung thêm vào hợp đồng | Như mục Hợp đồng của plan khung | Đổi trước Task 2 của Khung; sau đó phải sửa cả 8 plan game |
| Rời trang giữa ván | Tạm dừng, người chơi tự bấm Chơi tiếp | Sửa `PlayScreen` |
| Có bản mới khi đang chơi | Tab đang chơi đợi hết ván mới tải lại | Sửa `offline.ts` |
| “Xóa toàn bộ kỷ lục” | Không xóa ván dở và cài đặt | Sửa `clearRecords` |
| File sao lưu | Không gồm danh sách đề Sudoku đã chơi và game đã xem hướng dẫn, đúng theo spec | Thêm `meta` vào file, trước lần phát hành đầu |
| Màu bìa | 5 màu cho 8 game nên ba màu lặp lại | Thêm màu vào bảng của khung |

### Từng game

| Game | Đang chọn |
| --- | --- |
| Gộp Số | Hết nước là kết thúc ngay dù còn lượt hoàn tác. Hoàn tác rồi đi lại nước cũ thì ra đúng ô cũ. Mức Dễ có ván giữa trên 20 phút thì cân nhắc thêm một ô đá |
| Dò Mìn | Không phóng to, ô cố định 44 px và kéo bảng. Chạm giữ 400 ms để cắm cờ. Mở lan bỏ qua ô có cờ. Được cắm thừa cờ |
| Tháp Chồng | Khối chạy trong khoảng ±3,5 đơn vị, tốc độ tăng đều đến tầng 50. Bỏ qua lần chạm trong 150 ms đầu của mỗi khối. Không thưởng khi khớp liên tiếp. “Chất lượng 3D: Cao” không tự hạ |
| Cờ Caro | (!) Mức Khó xét thêm chuỗi nước bốn tối đa 8 lượt, mạnh hơn chữ trong spec. Chuột cũng bấm hai lần để đặt. Không có hoàn tác |
| Sudoku | Mức Khó cần bộ ba, X-Wing hoặc XY-Wing, không phải đoán. Ẩn số khi tạm dừng. Đề tính là đã chơi từ nước đầu tiên. Bộ 600 đề được khóa sau khi phát hành |
| Phá Gạch | Giữ Canvas 2D nếu đạt trung bình 58 fps, không quá 1% khung dài hơn 25 ms và p95 xử lý 4 ms. Người chơi tự thả bóng. Góc bật tối đa 60°. Sân luôn có nền tối |
| Lướt Làn | Mỗi hàng vật cản cần nhiều nhất một lần vuốt, chặt hơn spec. Tốc độ tăng theo quãng đường. Có nhớ lệnh nhảy 0,15 giây. Mặt đường tối và rộng hơn hình |
| Bi Mê Cung | Mọi máy cảm ứng đều được hỏi cách điều khiển ở lần chơi đầu. Đồng hồ chạy ngay khi vào ván. Rơi hố mất 0,5 giây rồi về điểm xuất phát. Đi từ góc trên trái tới góc dưới phải |

## Những gì chưa được kiểm

- Chưa có code của dự án. Một số phần kỹ thuật đã được chạy thử riêng khi viết plan; plan ghi rõ chỗ nào.
- Chưa thử gì trên iPhone, Android hay Cloudflare thật. Ba rủi ro lớn nhất là vuốt sát mép trên iPhone, chuyển dữ liệu từ Safari sang web đã cài, và fps của Phá Gạch.
- Độ dễ khó của từng mức mới chỉ được tính hoặc chạy bằng bot. Người thật chơi thử mới khóa thông số.
