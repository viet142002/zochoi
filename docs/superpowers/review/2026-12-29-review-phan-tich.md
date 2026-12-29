# Review phân tích và thiết kế web game offline Zô Chơi

Ngày review: 29/12/2026. Tài liệu được review: `docs/Web game offline phân tích và thiết kế.md` và 6 hình trong `docs/images/`. Bước này chỉ review, tài liệu gốc chưa bị sửa.

## 1. Kết luận

Hướng chung hợp lý: web tĩnh, PWA, IndexedDB, Cloudflare Workers Static Assets, mỗi game là một module nạp riêng. Hầu hết con số về phiên bản, dung lượng và giới hạn đều đúng. Tài liệu chưa đủ để viết code ngay vì có bốn điểm chặn:

1. **Cài web ra màn hình chính trên iPhone không giữ kỷ lục cũ.** Web đã cài dùng kho lưu trữ riêng, tách khỏi Safari. Người chơi làm theo lời khuyên của tài liệu sẽ thấy web trống.
2. **Cấu hình Cloudflare trong tài liệu làm hỏng cache khi phát hành bản mới.** Một file JS cũ không còn tồn tại sẽ được trả về dưới dạng HTML, mã 200, cache một năm. Tôi đã tái hiện được bằng wrangler trên máy.
3. **Bàn Dò Mìn không đạt vùng chạm 44 px ở cả ba mức**, không chỉ ở mức Khó.
4. **Interface `GameModule` chưa đủ để lưu ván và kỷ lục đúng như mô tả.** Mọi game đều phụ thuộc vào interface này nên cần chốt trước.

Ngoài ra có một quyết định lớn cần xem lại: Phaser chiếm khoảng 430 KB gzip, nhưng trong 5 game 2D chỉ Phá Gạch thật sự hưởng lợi từ nó.

**Mức độ:** *Chặn* là phải giải quyết trước khi viết code phần liên quan. *Nên sửa* là phải giải quyết trước khi phát hành. *Nhỏ* là sửa khi tiện.

## 2. Kiểm tra các con số

Dung lượng được đo ngày 29/12/2026 trong một thư mục tạm ngoài dự án: esbuild, minify, ESM, gzip mức 9. 1 KB = 1.000 byte.

| Nội dung trong tài liệu | Kết quả kiểm | Đánh giá | Nguồn |
| --- | --- | --- | --- |
| Phaser 4.3.0 | 4.3.0 | Đúng | npm registry |
| Phaser 427 KB gzip | 429,7 KB; import theo tên vẫn 429,0 KB, tức không tree-shake được | Đúng, lệch dưới 1% | Tự đo |
| Phaser khoảng 1,6 MB chưa nén | 1,58 MB | Đúng | Tự đo |
| PixiJS 8.24.0, 286 KB | 8.24.0, 286,8 KB; chỉ import phần cơ bản còn 170,8 KB | Đúng | npm, tự đo |
| KAPLAY 3001.0.19, 69 KB | 3001.0.19, 69,6 KB | Đúng | npm, tự đo |
| Three.js 0.188.0, khoảng 137 KB cho cảnh cơ bản | 0.188.0, 136,4 KB; import toàn bộ là 194,4 KB | Đúng | npm, tự đo |
| Vite 8 | 8.4.6 | Đúng | npm registry |
| vite-plugin-pwa 2 | 2.0.0, khai báo hỗ trợ Vite 8, dùng Workbox 7.4.1 | Đúng | npm registry |
| 20.000 file mỗi phiên bản, 25 MiB mỗi file | Đúng như vậy | Đúng | [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/) |
| 100.000 lượt gọi Worker mỗi ngày | Đúng như vậy | Đúng | [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/) |
| File tĩnh miễn phí, không giới hạn lượt | Đúng khi không bật `run_worker_first` | Đúng | [Billing and limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) |
| Tên miền không dùng nameserver Cloudflare thì phải chọn Pages | Đúng như vậy | Đúng | [Migrate from Pages](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/) |
| Safari xóa dữ liệu "sau 7 ngày không dùng" | Là 7 ngày **có sử dụng Safari** mà không tương tác với web, không phải 7 ngày lịch. Cuộn trang không tính là tương tác | **Chưa chính xác** | [WebKit 2020](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/), [Tracking Prevention](https://webkit.org/tracking-prevention/) |
| Web đã cài ra màn hình chính được miễn | Đúng, nhưng thiếu một ý quan trọng: kho dữ liệu tách khỏi Safari | **Đúng nhưng thiếu** | [Tracking Prevention](https://webkit.org/tracking-prevention/), [web.dev](https://web.dev/articles/storage-for-the-web) |
| `persist()` do WebKit tự quyết | Đúng; một tiêu chí được nêu là web có đang mở dưới dạng Home Screen Web App hay không | Đúng | [Storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/) |
| Trang chủ dưới 150 KB | Không đạt nếu dùng font đóng gói sẵn; đạt sát mức nếu cắt font | **Có điều kiện** | Mục 3 |
| Gói offline dưới 3 MB | Ước tính 1,1 đến 1,6 MB | Khả thi | Mục 3 |
| 60 fps với 2D, 30 fps với 3D trên máy tầm trung | Chưa có code để đo | Chưa kiểm được | Không có |

Không có số phiên bản hay giới hạn nào trong tài liệu bị sai hẳn. Điểm lệch duy nhất là cách diễn đạt quy định 7 ngày.

## 3. Ngân sách tải

### 3.1. Số đo thành phần

| Thành phần | KB truyền tải |
| --- | --- |
| Preact, hooks, idb, workbox-window | 9,4 |
| Service worker của Workbox (precache và routing) | 5,5 |
| Bricolage Grotesque biến thiên trục wght, latin và vietnamese của Fontsource | 53,9 |
| Be Vietnam Pro, mỗi độ đậm, latin và vietnamese của Fontsource | 34,5 đến 37,0 |
| Bricolage Grotesque sau khi cắt còn ASCII, dấu câu và tiếng Việt | 40,2 |
| Be Vietnam Pro sau khi cắt, mỗi độ đậm | 26,3 đến 28,3 |

Be Vietnam Pro không có gói font biến thiên trên Fontsource, nên mỗi độ đậm là một file riêng. File woff2 đã được nén sẵn, gzip không làm nhỏ thêm. Vì vậy tiêu chí "dưới 150 KB gzip" nên đổi thành "dưới 150 KB truyền tải trong lần tải trang chủ đầu tiên, không tính phần service worker tải nền".

### 3.2. Trang chủ

Code khung, CSS và ảnh bìa là **ước tính**, vì chưa có code.

| Thành phần | Font đóng gói sẵn | Font tự cắt |
| --- | --- | --- |
| Bricolage và Be Vietnam Pro 400, 600 | 124,9 | 94,2 |
| Preact, idb, workbox-window | 9,4 | 9,4 |
| Code khung, chuỗi hai ngôn ngữ, CSS, HTML (ước tính) | 20 đến 25 | 20 đến 25 |
| Ảnh bìa (ước tính, SVG cho 2D, WebP cho 3D) | 15 đến 30 | 15 đến 30 |
| **Tổng** | **169 đến 189, vượt** | **139 đến 159, sát mức** |

Kết luận: mục tiêu khả thi nhưng không còn dư. Để giữ được, cần tự cắt font khi build, chỉ dùng hai độ đậm của Be Vietnam Pro, vẽ bìa 2D bằng SVG, tải trễ ảnh bìa ngoài màn hình và đặt kiểm tra dung lượng trong CI. Nếu vẫn vượt, dùng font hệ thống cho nội dung sẽ giảm thêm khoảng 54 KB.

### 3.3. Toàn bộ gói offline

| Thành phần | KB |
| --- | --- |
| Phaser (đo) | 430 |
| Three.js (đo) | 136 đến 194 |
| Khung, thư viện, service worker | 35 đến 40 |
| Font | 94 đến 162 |
| Code 8 game, đề Sudoku (ước tính) | 100 đến 200 |
| Bìa và icon PWA (ước tính) | 100 đến 200 |
| Âm thanh (ước tính, chưa có danh sách) | 200 đến 400 |
| **Tổng** | **khoảng 1.100 đến 1.630** |

Mức 3 MB khả thi và còn dư khoảng một nửa. Âm thanh là biến số lớn nhất. Nếu bỏ Phaser, tổng giảm 430 KB.

## 4. Phát hiện mức chặn

### C1. Cài ra màn hình chính trên iPhone làm người chơi tưởng mất kỷ lục

Tài liệu khuyên gợi ý cài sau ván đầu tiên có kỷ lục, và mockup Cài đặt ghi "Cài đặt để giữ lại". Theo [web.dev](https://web.dev/articles/storage-for-the-web), web cài ra màn hình chính trên iOS có kho lưu trữ mới và không chia sẻ gì với Safari. WebKit nói đây là [chủ ý thiết kế](https://bugs.webkit.org/show_bug.cgi?id=181849). Nguồn này có từ 2018 đến 2022, nên cần kiểm lại trên iPhone thật.

Hệ quả: kỷ lục vừa đạt không theo sang web đã cài, và web đã cài phải được mở một lần khi có mạng mới chơi offline được.

**Đề xuất:**

- Trên iOS, gợi ý cài sớm, trước khi có dữ liệu đáng tiếc. Gợi ý phải bỏ qua được.
- Nếu đã có kỷ lục, màn hướng dẫn cài gồm ba bước: xuất dữ liệu, cài, rồi nhập dữ liệu trong web vừa cài.
- Trong web vừa cài và còn trống, hiện dòng "Đã chơi trên Safari? Nhập dữ liệu".
- Nhắc mở web vừa cài khi còn mạng và chờ thấy "Sẵn sàng offline".
- Chỉ gọi `persist()` khi đang chạy ở chế độ `standalone`, hoặc trên trình duyệt khác Safari.
- Đưa xuất và nhập dữ liệu lên bước Khung của lộ trình, vì quy trình cài phụ thuộc vào nó.

### C2. File JS cũ bị trả về thành HTML và cache một năm

Tài liệu dùng `not_found_handling: "single-page-application"` cùng quy tắc `immutable` cho `/assets/*`. Tôi chạy đúng cấu hình đó bằng wrangler 4.177.0 trên máy và gọi `/assets/old-hash.js`, một file không tồn tại. Kết quả là mã 200, `Content-Type: text/html`, `Cache-Control: public, max-age=31536000, immutable`. Tôi chưa kiểm trên Cloudflare thật.

Khi phát hành bản mới, người đang mở bản cũ mà chưa cache xong sẽ gọi file hash cũ, nhận HTML, và `import()` lỗi. Trình duyệt còn có thể giữ phản hồi sai này một năm.

**Đề xuất:** dùng định tuyến bằng hash (`/#/gop-so`) và bỏ `not_found_handling`, để file thiếu trả về 404. Khi `import()` lỗi, khung hiện nút "Tải lại bản mới", không để màn hình trắng.

**Bổ sung sau khi thử lại:** chỉ bỏ `not_found_handling` là chưa đủ. File thiếu trả về 404 nhưng vẫn mang `immutable` một năm. Cần bỏ luôn quy tắc `immutable`, dùng header mặc định của Cloudflare.

### C3. Vùng chạm 44 px mâu thuẫn với cỡ bàn

Mockup rộng 390 px logic. Đo trên hình, ô Dò Mìn mức Dễ khoảng 41 px. Tính theo cùng lề và khe, mức Trung bình 10 cột còn khoảng 32 px, mức Khó 12 cột còn khoảng 26 px. Tài liệu chỉ nói mức Khó cần phóng to. Cờ Caro 15 cột cũng chỉ còn khoảng 24 px mỗi ô.

**Đề xuất:** nêu ngoại lệ rõ ràng cho game bàn.

- Dò Mìn: giảm lề để mức Dễ đạt 44 px. Hai mức còn lại giữ ô tối thiểu 44 px và cho kéo bảng, kèm nút chuyển chế độ "Mở" và "Cắm cờ".
- Cờ Caro: chạm lần đầu để ngắm, chạm lần hai hoặc bấm nút để đặt quân.

### C4. Interface module game chưa đủ

| Thiếu | Hậu quả | Đề xuất |
| --- | --- | --- |
| Khung không có cách hỏi trạng thái ván | Không lưu được khi trang bị ẩn như tài liệu hứa | Thêm `getState(): unknown \| null` vào `GameInstance` |
| `metric` thiếu loại số tầng | Tháp Chồng không biểu diễn được | Thêm `'floors'` |
| `metric` và `better` nằm trong từng bản ghi | Có thể lệch với định nghĩa game | Chuyển sang `games.ts`, bản ghi chỉ giữ số |
| `version` nằm trong module tải trễ | Trang chủ không biết ván dở còn hợp lệ nếu chưa tải game | Chuyển `saveVersion` sang `games.ts` |
| `onEnd` chỉ có thắng hoặc thua | Cờ Caro có hòa; game vô tận không có thắng | Dùng `outcome: 'won' \| 'lost' \| 'draw' \| 'ended'` |
| Chưa rõ ai giữ đồng hồ | Dễ sai khi tạm dừng hoặc khôi phục | Logic game giữ thời gian đã chơi, khung chỉ hiển thị |
| Không có đường báo lỗi | Mất WebGL hoặc lỗi nạp thành màn hình trắng | Thêm `onError` vào `GameContext` |
| `HelpContent` không có hình | Trang hướng dẫn yêu cầu hình minh họa | Thêm thành phần minh họa riêng cho mỗi game |

Cũng cần quy định: khi ván kết thúc, khung xóa ván dở trong cùng một transaction với việc ghi kỷ lục.

## 5. Phát hiện nên sửa

### 5.1. Offline và cập nhật

- **O1. Precache mặc định bỏ sót file.** Workbox mặc định chỉ lấy `js, wasm, css, html` ([tài liệu](https://developer.chrome.com/docs/workbox/modules/workbox-build)). Font, ảnh, âm thanh và JSON sẽ thiếu khi mất mạng. Đề xuất: khai báo `globPatterns` gồm cả `woff2, svg, webp, png, json` và định dạng âm thanh đã chọn. Kịch bản kiểm thử phải mở từng game khi offline.
- **O2. Giới hạn 2 MiB mỗi file.** Phaser 1,58 MB vẫn lọt, nhưng nếu gộp thêm code vào cùng chunk thì có thể vượt và làm hỏng build. Đề xuất: tách engine thành chunk riêng.
- **O3. "Sẵn sàng offline" là trạng thái, không phải sự kiện.** `onOfflineReady` chỉ báo khi cài xong. Lần mở sau phải tự kiểm service worker đang hoạt động và cache còn đủ. Cần thêm chữ cho trạng thái đang tải và tải lỗi.
- **O4. Cập nhật khi mở nhiều tab.** Tab A đồng ý cập nhật có thể ảnh hưởng tab B đang chơi. Đề xuất: lưu ván trước khi tải lại, chỉ áp dụng ở màn không có ván, và kiểm thử với hai tab.
- **O5. Tăng phiên bản game làm mất ván dở.** Đây là lựa chọn chấp nhận được, nhưng chỉ nên tăng `saveVersion` khi định dạng trạng thái đổi, không theo mỗi lần phát hành.

### 5.2. Dữ liệu

- **D1. Phạm vi sao lưu không nhất quán.** Phần Tóm tắt có thể hiểu là xuất được cả ván dở và cài đặt, còn mockup ghi "Lưu kỷ lục ra một file". Đề xuất: xuất kỷ lục, cài đặt và ván dở; khi nhập, chỉ thay ván dở nếu máy chưa có.
- **D2. Chưa có luật gộp số ván.** Nếu cộng dồn, nhập cùng một file hai lần sẽ nhân đôi. Đề xuất: lấy giá trị lớn hơn cho `plays` và `wins`.
- **D3. File nhập là dữ liệu không tin cậy.** Cần kiểm cấu trúc, phiên bản, kiểu số, mã game và giới hạn kích thước trước khi ghi. Ghi trong một transaction.
- **D4. Một ván dở cho mỗi game.** Bấm Chơi ở mức khác sẽ âm thầm xóa ván cũ. Đề xuất: giữ một ván mỗi game, nhưng hỏi trước khi thay.
- **D5. Lưu khi trang bị ẩn có thể không kịp xong trên iOS.** Đề xuất: game thời gian thực lưu định kỳ khoảng 5 giây và khi tạm dừng, ngoài `visibilitychange`.
- **D6. IndexedDB có thể không mở được hoặc hết chỗ.** Khi đó vẫn cho chơi, và báo rõ "Kỷ lục sẽ không được lưu".
- **D7. "Xóa toàn bộ kỷ lục" chưa có bước xác nhận.** Cần hộp xác nhận và gợi ý xuất trước.

### 5.3. iOS, âm thanh, bộ nhớ

- **I1. iPhone không có API rung.** [Can I use](https://caniuse.com/vibration) ghi iOS Safari chưa hỗ trợ đến 27.3. Ẩn công tắc "Rung khi chạm" khi không có `navigator.vibrate`.
- **I2. Âm thanh chưa được thiết kế.** Tài liệu chỉ nói mở sau lần chạm đầu. Cần thêm: danh sách âm, nguồn và giấy phép, khôi phục sau cuộc gọi hoặc khi quay lại web. Khung nên giữ một `AudioContext` chung cho cả game 2D và 3D.
- **I3. Cử chỉ hệ thống.** Vuốt từ mép trái có thể kích hoạt quay lại trong Safari; chạm giữ có thể mở menu hoặc chọn chữ. Cần `touch-action`, tắt chọn chữ trên bàn chơi và chừa lề an toàn cho tai thỏ, thanh dưới.
- **I4. Tiêu chí bộ nhớ chưa đo được.** "Vào ra 20 lần không tăng bộ nhớ" cần phương pháp. Đề xuất: sau 20 lần, số canvas và WebGL context đang sống bằng 0, `renderer.info.memory` về 0, heap trên Chrome lệch không quá 10%; trên iPhone thì không bị tải lại trang.
- **I5. Mất WebGL context.** iOS có thể thu hồi context khi web ở nền. README của Phaser nói renderer v4 chịu được việc này; phần Three.js phải tự xử lý và kiểm thử.
- **I6. Bi Mê Cung.** Nghiêng máy làm màn hình tự xoay. Cần quy đổi trục theo hướng màn hình, nút lấy lại vị trí cân bằng, và đường dự phòng khi người chơi từ chối quyền cảm biến.

### 5.4. Trợ năng

- **A1. Bàn phím chưa đủ.** Yêu cầu nói chơi được bằng bàn phím, nhưng Dò Mìn và Cờ Caro chỉ có thao tác chuột. Đề xuất: mũi tên để di chuyển, Enter để mở hoặc đặt quân, F để cắm cờ, Escape để tạm dừng.
- **A2. Độ tương phản không đạt ở vài chỗ** (tính theo công thức WCAG):

| Cặp màu | Tỷ lệ | Mức cần | Kết quả |
| --- | --- | --- | --- |
| Chữ phụ trên nền | 6,31 | 4,5 | Đạt |
| Chữ trắng trên nút xanh | 4,61 | 4,5 | Đạt sát |
| Mục đang chọn màu xanh trên nền | 4,10 | 4,5 với chữ thường | Không đạt; trên thẻ trắng thì đạt |
| Số tầng trắng trên nền tím | 2,09 | 3,0 | Không đạt |
| Quân X trên bàn xanh nhạt | 1,73 | 3,0 | Không đạt |
| Quân O trên bàn xanh nhạt | 2,84 | 3,0 | Không đạt sát |
| Ô Dò Mìn chưa mở so với nền | 2,68 | 3,0 | Không đạt |

  Đề xuất: số tầng dùng màu `#16203A`; bàn Cờ Caro trong game dùng nền trắng; làm đậm màu ô chưa mở.
- **A3. Canvas không đọc được bằng trình đọc màn hình.** Lý do tài liệu nêu để làm Sudoku bằng DOM cũng đúng với Gộp Số, Dò Mìn và Cờ Caro. Xem mục 7.
- **A4. Phím giữ cho Dò Mìn cần đường thay thế.** Nút chuyển chế độ cắm cờ ở C3 giải quyết luôn điểm này.

### 5.5. Luật và cân bằng từng game

| Game | Vấn đề | Đề xuất |
| --- | --- | --- |
| Gộp Số | Hoàn tác có trong mockup nhưng không có luật. Lưới 5×5 kéo ván rất dài, trái với "ván ngắn". Chưa nói 2048 có phải là thắng | Hoàn tác từng nước, tối đa 3 lần mỗi ván, lưu cùng ván dở. Đạt 2048 thì báo thắng và cho chơi tiếp. Đo độ dài ván 5×5 khi chơi thử |
| Dò Mìn | "Ô đầu tiên an toàn" không nói có gồm ô xung quanh không. Mẹo "bắt đầu từ góc" chỉ có lợi khi chỉ riêng ô đầu an toàn | Ô đầu và 8 ô quanh đều không có mìn, nên luôn mở được một vùng. Khi đó bỏ mẹo góc và đổi sang mẹo đọc số. Chấp nhận có lúc phải đoán, và nói rõ điều này |
| Tháp Chồng | Không có bề rộng khối nên không biết khoảng thời gian bấm đúng. Nếu khối rộng 1 đơn vị, mức Khó chỉ có 10 mili giây, ngắn hơn một khung hình 60 fps | Định nghĩa bề rộng khối và quy ngưỡng về mili giây: khoảng 120, 80 và 50. Nêu tốc độ có tăng dần không |
| Cờ Caro | Không có cỡ bàn, ai đi trước, hòa, có chặn hai đầu không. Thoát giữa ván giữ được chuỗi thắng | Bàn 15×15, từ 5 quân là thắng, không xét chặn hai đầu, người chơi đi trước, hòa giữ nguyên chuỗi, bỏ ván tính là thua |
| Phá Gạch | "Phá hết gạch" rồi làm gì chưa rõ, nên "điểm cao nhất" có thể bị chặn trần | Hết gạch thì sang bàn mới, bóng nhanh hơn; hết mạng thì kết thúc |
| Lướt Làn | Xu có trong mockup nhưng không có luật. Ở 36 m/giây và cách 20 m chỉ còn 0,56 giây giữa hai vật cản | Bỏ xu ở bản đầu. Bộ sinh vật cản phải luôn chừa đường đi được, tính theo thời gian đổi làn và nhảy |
| Sudoku | Số ô cho sẵn không phản ánh đúng độ khó. Chưa có ghi chú nháp, báo lỗi, số lượng đề | Phân mức theo kỹ thuật cần dùng để giải. 200 đề mỗi mức. Có ghi chú nháp và hoàn tác |
| Bi Mê Cung | Rơi xuống hố thì sao chưa nêu | Về điểm xuất phát, đồng hồ chạy tiếp |

### 5.6. Chữ và mockup không khớp

- **M1. Trang chủ hiện 8 game nhưng đợt 1 chỉ có 3.** Lưới 3 game và bộ lọc 2D, 3D sẽ trông trống. Đề xuất: chỉ hiện game đã có và ẩn bộ lọc cho đến khi có ít nhất 6 game. Không dùng thẻ "Sắp có".
- **M2. Giao diện tối có công tắc nhưng không có bảng màu.** Đề xuất: bỏ công tắc ở bản đầu. Đây là câu hỏi 5 cho chủ dự án.
- **M3. Thanh trên cùng.** Tài liệu nói mọi game hiện kết quả hiện tại trên thanh. Tháp Chồng lại đặt số tầng ở giữa màn. Ghi thành ngoại lệ.
- **M4. "Trung bình" và "Vừa".** Màn Kỷ lục dùng "Vừa", nơi khác dùng "Trung bình". Dùng "Trung bình"; bảng Kỷ lục chỉ hiện biểu tượng vạch kèm nhãn cho trình đọc màn hình.
- **M5. Kỷ lục Cờ Caro dịch lệch.** Bản Việt ghi "4 trận thắng", bản Anh ghi "4 wins in a row". Chỉ số là chuỗi thắng, nên bản Việt phải là "4 trận thắng liên tiếp".
- **M6. Trang chủ hiện kỷ lục của mức nào không được nêu.** Mockup cho thấy đó không phải lúc nào cũng là kỷ lục cao nhất. Quy ước: hiện kỷ lục của mức chơi gần nhất.
- **M7. "Hai lần chạm để vào chơi"** không đúng ở lần đầu, vì trang hướng dẫn tự hiện. Ghi rõ là từ lần thứ hai.

Bàn Dò Mìn trong mockup hợp lệ: các số, cờ và "Còn 7 mìn" khớp với mức Dễ 10 mìn. Điểm 5.684 của Gộp Số cũng khớp với các ô trên bàn.

### 5.7. Kiểm thử và i18n

- **T1. Chưa có danh sách thiết bị thật.** Playwright WebKit không thay được Safari trên iPhone. Cần ít nhất một iPhone và một Android tầm trung, cùng một danh sách kiểm tay: cài, mở offline, cập nhật, xuất và nhập dữ liệu, âm thanh sau cuộc gọi.
- **T2. Ngẫu nhiên phải kiểm thử được.** `logic.ts` nhận hàm ngẫu nhiên có hạt giống, và lưu trạng thái đó cùng ván dở.
- **T3. Vòng lặp game phải tách khỏi tốc độ khung hình,** nếu không game chạy nhanh hơn trên màn hình 120 Hz.
- **N1. Bảng tiếng Anh thiếu cột bàn phím và chuột,** trong khi `HelpContent.keyboard` là bắt buộc cho cả hai ngôn ngữ.
- **N2. Khi đổi ngôn ngữ** phải đổi cả thuộc tính `lang` của trang. Số ít và số nhiều tiếng Anh ("1 floor", "2 floors") nên dùng `Intl.PluralRules`.

## 6. Phát hiện nhỏ

- Phần Tóm tắt nên ghi "sau 7 ngày dùng Safari mà không mở web" thay cho "sau 7 ngày không dùng".
- Có thể dùng bản `phaser-arcade-physics` có sẵn (375 KB gzip) nếu vẫn chọn Phaser, giảm khoảng 55 KB.
- Màn Kỷ lục trong mockup thiếu Phá Gạch và Bi Mê Cung. Quy ước nên là chỉ hiện game đã chơi.
- Tháp Chồng và Cờ Caro trong màn Kỷ lục không có đơn vị, còn Lướt Làn thì có.
- Chưa có manifest, bộ icon, thẻ chia sẻ mạng xã hội và trang giới thiệu quyền riêng tư.
- Mức giảm chất lượng 3D "khi fps dưới 30" cần khoảng đo, ví dụ trung bình 2 giây, để không bật tắt liên tục.

## 7. Lộ trình và chiến lược

### 7.1. Đánh giá lộ trình hiện tại

Làm khung trước là đúng. Có ba điểm yếu:

- Bước Khung không có game nào, nên interface được chốt khi chưa có gì kiểm chứng.
- Xuất và nhập dữ liệu nằm ở bước 4, quá muộn so với vấn đề C1.
- Dò Mìn, Cờ Caro và Sudoku dùng chung kiểu bàn ô nhưng bị rải ra ba đợt.

### 7.2. Vai trò của Phaser

Phá Gạch cần vòng lặp và va chạm bóng. Gộp Số, Dò Mìn, Cờ Caro và Sudoku là lưới ô, làm được bằng DOM và CSS, có sẵn focus, bàn phím và trình đọc màn hình. Như vậy 430 KB của Phaser phục vụ một game duy nhất, và chỉ cần va chạm tròn với hộp, đúng loại mà tài liệu đã định tự viết cho game 3D.

### 7.3. Ba phương án

| | A. Giữ như tài liệu | B. Bàn ô bằng DOM, phát hành sớm | C. Dồn vào 3D |
| --- | --- | --- | --- |
| Ý chính | Phaser và Three.js ngay từ đợt 1 | Game bàn ô dùng DOM; Three.js cho 3D; chưa thêm Phaser | Tháp Chồng, Lướt Làn, Bi Mê Cung trước |
| Thứ tự | Khung, Gộp Số, Tháp Chồng, Dò Mìn, rồi đợt 2 và 3 | Khung cùng Gộp Số, Dò Mìn, Tháp Chồng, Cờ Caro, Sudoku, Phá Gạch, Lướt Làn, Bi Mê Cung | Khung cùng Tháp Chồng, Lướt Làn, Bi Mê Cung, rồi game bàn ô |
| Điểm mạnh | Sẵn công cụ cho hiệu ứng và game hành động 2D sau này | Nhẹ hơn 430 KB, trợ năng tốt, tái dùng một thành phần bàn ô, lỗi iOS lộ sớm | Khác biệt rõ nhất, dễ gây ấn tượng |
| Điểm yếu | Hai engine phải học và dọn bộ nhớ; canvas khó tiếp cận | Hiệu ứng 2D phải tự viết; nếu sau này làm nhiều game hành động 2D thì có thể phải thêm engine | Rủi ro hiệu năng và cảm biến dồn lên đầu; bản đầu ra chậm |
| Hợp khi | Dự định làm nhiều game hành động 2D | Ưu tiên nhẹ, bền, ra sớm | Mục tiêu chính là gây ấn tượng hoặc học 3D |

### 7.4. Khuyến nghị: phương án B

Phương án B giữ nguyên 8 game và ba game đợt 1, chỉ đổi cách làm và thứ tự sau đó:

1. **Khung và Gộp Số cùng lúc.** Gồm hai ngôn ngữ, IndexedDB, PWA, xuất và nhập dữ liệu, deploy. Xong khi chơi được Gộp Số trên iPhone đã cài, ở chế độ máy bay.
2. **Dò Mìn.** Rút ra phần bàn ô dùng chung từ hai game thật.
3. **Tháp Chồng.** Kiểm chứng Three.js, `destroy()` và ngân sách. Phát hành bản đầu.
4. **Cờ Caro, rồi Sudoku.** Tái dùng bàn ô. Cờ Caro thêm Web Worker.
5. **Phá Gạch.** Thử Canvas 2D trước. Chỉ thêm Phaser nếu bản thử không đạt.
6. **Lướt Làn, rồi Bi Mê Cung.** Để cảm biến nghiêng ở cuối vì rủi ro cao nhất.

Mỗi plan game nên có cùng khung: luật đầy đủ, trạng thái lưu, tham số ba mức, điều khiển cho chạm, chuột và bàn phím, màn hình, trợ năng, âm thanh, kiểm thử, tiêu chí xong.

## 8. Câu hỏi cho chủ dự án

Xếp theo mức ảnh hưởng.

1. **Mục tiêu chính của dự án là gì: có nhiều người chơi, làm sản phẩm cá nhân để trưng bày, hay để học?** Câu trả lời quyết định chọn phương án A, B hay C.
2. **Có đồng ý bỏ Phaser ở đợt 1 và làm game bàn ô bằng DOM không?** Đây là thay đổi lớn nhất so với tài liệu.
3. **iPhone có phải nền tảng bắt buộc của bản đầu không, và bạn có iPhone cùng Android thật để thử không?** Nếu không bắt buộc, phần C1 đơn giản hơn nhiều.
4. **Sau này có chắc muốn bảng xếp hạng online, quảng cáo hoặc thu tiền không?** Nếu có, cần tính trước chống gian lận, quyền riêng tư và điều kiện giấy phép tài nguyên.
5. **Giao diện tối có cần ở bản đầu không?** Nếu có, phải thiết kế thêm một bảng màu và kiểm lại mọi game.
6. **Bạn đã có tên miền chưa, và có dùng nameserver Cloudflare được không?** Câu trả lời quyết định Workers hay Pages. Đổi địa chỉ sau khi phát hành cũng làm người chơi mất dữ liệu, vì dữ liệu gắn với tên miền.
7. **Âm thanh lấy từ đâu: tự làm, mua, hay dùng thư viện miễn phí? Có cần nhạc nền không?** Nhạc nền là thứ dễ làm vượt 3 MB nhất.

## 9. Điểm tự quyết được

Các đề xuất dưới đây sẽ được dùng nếu chủ dự án không phản đối.

| Điểm | Đề xuất |
| --- | --- |
| Định tuyến | Dùng hash, bỏ chế độ single-page-application |
| Luật Hoàn tác, vùng an toàn Dò Mìn, Cờ Caro, Phá Gạch, Bi Mê Cung | Theo bảng ở mục 5.5 |
| Xu trong Lướt Làn | Bỏ khỏi bản đầu và khỏi mockup |
| Ván dở | Một ván mỗi game, hỏi trước khi thay |
| Gộp dữ liệu khi nhập | Giữ kỷ lục tốt hơn, lấy số ván lớn hơn |
| Tên mức độ khó | "Trung bình" ở mọi nơi |
| Trang chủ khi ít game | Chỉ hiện game đã có, ẩn bộ lọc |
| Font | Tự cắt, Bricolage biến thiên và Be Vietnam Pro 400, 600 |
| Ngân sách | Kiểm trong CI: trang chủ 150 KB, toàn gói 3 MB |
| Rung | Ẩn công tắc trên máy không hỗ trợ |

## 10. Giới hạn của lần review này

- Chưa chạy gì trên iPhone, Android hay Cloudflare thật. C2 chỉ được tái hiện bằng wrangler trên máy.
- Code khung, code game, ảnh và âm thanh trong bảng ngân sách là ước tính.
- Kích thước ô được đo từ ảnh mockup, có thể lệch 1 đến 2 px.
- Ngưỡng mili giây, số đề Sudoku và số lần hoàn tác là giá trị khởi điểm, cần chỉnh sau khi chơi thử.
- Các điểm I3, D5 và O4 dựa trên hiểu biết chung về trình duyệt, chưa có phép thử riêng.
