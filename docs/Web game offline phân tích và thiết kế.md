# Web game offline: phân tích và thiết kế

Dec 29, 2026 · @Nguyễn Quốc Việt

Bản 2, cập nhật sau review ngày 29/12/2026. Trạng thái: **chờ chủ dự án duyệt**, chưa viết code. Xem [bản gốc](superpowers/archive/2026-12-29-phan-tich-goc.md) và [báo cáo review](superpowers/review/2026-12-29-review-phan-tich.md).

Cách đọc: chỗ ghi **(đã chốt)** là quyết định của chủ dự án. Chỗ ghi **(đề xuất)** do người viết tự chọn và chủ dự án có thể đổi. Phần còn lại giữ từ bản gốc hoặc là hệ quả kỹ thuật.

## Tóm tắt

Zô Chơi, viết không dấu là zochoi, là web gồm 8 game nhỏ chơi được khi mất mạng, làm cho bản thân và bạn bè. Game bàn ô dùng **DOM**, game 3D dùng **Three.js**, đóng gói thành PWA và đưa lên **Cloudflare Workers Static Assets**. Web không cần server nên gói free là đủ.

- **8 game đề xuất:** 5 game 2D và 3 game 3D. Bản đầu tiên chỉ có 3 game: Gộp Số, Dò Mìn, Tháp Chồng.
- **Độ khó:** game nào cũng có Dễ, Trung bình, Khó. Mỗi mức có kỷ lục riêng, mỗi game có một trang hướng dẫn chơi.
- **Giao diện:** có sáng và tối ngay từ bản đầu.
- **Dữ liệu:** kỷ lục, ván đang chơi và cài đặt nằm trong IndexedDB trên máy người chơi, có thể xuất ra file để sao lưu.
- **Rủi ro lớn nhất:** Safari xóa dữ liệu sau 7 ngày có dùng Safari mà không tương tác với web. Cài web ra màn hình chính thì tránh được, nhưng web đã cài trên iPhone lại dùng kho dữ liệu riêng. Kỷ lục cũ chỉ sang được bằng cách xuất rồi nhập.

## Mục đích và lý do

Mục đích là có người chơi thật **(đã chốt)**. Người chơi là chủ dự án và bạn bè, chưa có kế hoạch thu tiền **(đã chốt)**.

Điều này dẫn tới ba ưu tiên khi phải chọn:

1. Chạy ổn trên điện thoại của bạn bè quan trọng hơn có nhiều game.
2. Có bản chơi được sớm để nhận góp ý quan trọng hơn làm đủ rồi mới đưa ra.
3. Không làm mất kỷ lục của người chơi quan trọng hơn hiệu ứng đẹp.

### Mục tiêu

| Mục tiêu | Cách biết là đạt |
| --- | --- |
| Chơi offline | Bật chế độ máy bay, mở lại web, vào được mọi game đã phát hành |
| 3 độ khó mỗi game | Chọn mức trước khi chơi; kỷ lục tách theo mức |
| Lưu trên thiết bị | Đóng trình duyệt rồi mở lại, kỷ lục và ván dở vẫn còn |
| Chạy tốt trên iPhone và Android **(đã chốt)** | Qua cổng kiểm tra trên cả hai máy thật của chủ dự án |
| Chơi được bằng chạm, chuột và bàn phím | Chơi trọn một ván bằng từng cách |
| Giao diện sáng và tối **(đã chốt)** | Mọi màn đọc rõ ở cả hai chế độ, đạt tương phản ở phần Quy ước thiết kế |
| Mượt | 60 fps với game 2D có chuyển động, tối thiểu 30 fps với game 3D trên hai máy thật |
| Tải nhẹ | Lần tải trang chủ đầu tiên dưới 150 KB truyền tải, không tính phần service worker tải nền; toàn bộ gói offline dưới 3 MB |
| Có người chơi thật | Ít nhất 5 người bạn chơi bản đầu và gửi góp ý trước khi bắt đầu Giai đoạn 4 **(đề xuất)** |

### Không làm

- Tài khoản, bảng xếp hạng online, chơi nhiều người, vì những phần này cần server.
- Quảng cáo, thu tiền.
- Theo dõi hành vi người chơi. Góp ý được hỏi trực tiếp từ bạn bè **(đề xuất)**.
- Ứng dụng trên App Store hoặc Google Play.

### Điều phải tránh

Dự án coi như thất bại nếu một trong những điều sau xảy ra, dù mọi tính năng đều chạy:

- Người chơi mất kỷ lục mà không được báo trước.
- Web báo “Sẵn sàng offline” nhưng có game không mở được khi mất mạng.
- Bản cập nhật cắt ngang ván đang chơi hoặc để lại màn hình trắng.
- Game chỉ chơi tốt trên máy tính, còn trên điện thoại thì bấm nhầm liên tục.

### Ràng buộc

- Chỉ dùng gói free của Cloudflare, không viết Worker script.
- Mọi file cần để chơi, gồm font và âm thanh, phải tự host.
- Mỗi chuỗi hiển thị có đủ tiếng Việt và tiếng Anh.
- Phiên bản tối thiểu: iOS 16.4 và Chrome 111 trên Android **(đề xuất, là giả định)**. Máy cũ hơn thì hiện thông báo thay vì màn trắng.
- Điện thoại chỉ hỗ trợ màn dọc **(đề xuất)**. Máy tính và máy tính bảng không bị giới hạn này.
- Không dùng tên hoặc hình thức của Tetris, vì đó là thương hiệu được bảo hộ.

## Phương án đã cân nhắc

| | A. Phaser và Three.js | B. DOM và Three.js | C. Dồn vào 3D |
| --- | --- | --- | --- |
| Ý chính | Hai engine ngay từ đợt 1 | Game bàn ô dùng DOM, game 3D dùng Three.js, hoãn Phaser | Tháp Chồng, Lướt Làn, Bi Mê Cung trước |
| Điểm mạnh | Sẵn công cụ cho hiệu ứng và game hành động 2D | Nhẹ hơn khoảng 430 KB, có sẵn focus và trình đọc màn hình, ra bản chơi được sớm | Khác biệt rõ nhất |
| Điểm yếu | Phaser nặng, canvas khó tiếp cận, hai engine phải dọn bộ nhớ | Hiệu ứng 2D phải tự viết | Rủi ro hiệu năng và cảm biến dồn lên đầu |

**Chủ dự án chọn B (đã chốt).** Phương án này hợp với mục đích vì bạn bè có thể chơi sớm, web nhẹ và lỗi trên iPhone lộ ra ngay từ game đầu. Trong năm game 2D, chỉ Phá Gạch cần vòng lặp vật lý, nên mang Phaser vào từ đầu là quá nặng.

## Chọn công nghệ

| Việc | Chọn | Lý do |
| --- | --- | --- |
| Ngôn ngữ, build | TypeScript, Vite 8 | Tách code theo từng game bằng `import()` |
| Giao diện và game bàn ô | Preact, CSS | Cú pháp như React nhưng rất nhẹ; ô bàn là phần tử thật |
| Game 3D | Three.js 0.188 | Khoảng 136 KB gzip với một cảnh cơ bản |
| Phá Gạch | Canvas 2D, tự viết va chạm | Chỉ có va chạm tròn với hộp |
| Offline | vite-plugin-pwa 2 (Workbox) | Tự sinh service worker và danh sách file cache |
| Lưu dữ liệu | IndexedDB qua `idb` | Bất đồng bộ, lưu được ván đang chơi |
| Kiểm thử | Vitest, Playwright | Vitest cho luật chơi, Playwright cho kịch bản mất mạng |

Ba game 3D chỉ cần va chạm hộp và hình tròn, tự viết vài chục dòng là đủ. Khi có game cần vật lý thật thì mới thêm Rapier.

### Khi nào mới thêm Phaser

Chỉ xem lại ở bước Phá Gạch, nếu bản Canvas 2D không đạt 60 fps trên hai máy thật hoặc va chạm sai mà không sửa được. Khi đó so sánh lại các thư viện sau.

| Thư viện | Phiên bản npm | Dung lượng gzip | Có sẵn cho game |
| --- | --- | --- | --- |
| [Phaser](https://www.npmjs.com/package/phaser) | 4.3.0 | 430 KB | Scene, input, âm thanh, tween, vật lý |
| [PixiJS](https://www.npmjs.com/package/pixi.js) | 8.24.0 | 287 KB, còn 171 KB nếu chỉ import phần cơ bản | Chỉ vẽ hình |
| [KAPLAY](https://www.npmjs.com/package/kaplay) | 3001.0.19 | 70 KB | Khá đủ, cộng đồng nhỏ hơn |

Dung lượng đo ngày 29/12/2026: import cả thư viện, đóng gói bằng esbuild, nén gzip mức 9.

### Ngân sách tải

| Phần | Trang chủ, KB | Toàn bộ gói, KB |
| --- | --- | --- |
| Font đã cắt: Bricolage biến thiên, Be Vietnam Pro 400 và 600 (đo) | 94 | 94 |
| Preact, idb, workbox-window (đo) | 9 | 9 |
| Service worker (đo) | Không tính | 6 |
| Three.js (đo) | 0 | 136 đến 194 |
| Khung, chuỗi, CSS (ước tính) | 20 đến 25 | 20 đến 25 |
| Bìa và icon (ước tính) | 15 đến 30 | 100 đến 200 |
| Code 8 game và đề Sudoku (ước tính) | 0 | 100 đến 200 |
| Âm thanh (ước tính) | 0 | 50 đến 200 |
| **Tổng** | **khoảng 138 đến 158** | **khoảng 515 đến 930** |

Gói offline còn rất dư. Trang chủ thì sát mức, nên phải tự cắt font khi build, chỉ dùng hai độ đậm Be Vietnam Pro, vẽ bìa 2D bằng SVG và tải trễ bìa ngoài màn hình. CI báo lỗi khi vượt một trong hai ngân sách. Nếu vẫn vượt, dùng font hệ thống cho nội dung sẽ giảm khoảng 54 KB **(đề xuất)**.

## Game đề xuất

Tám game dưới đây đều chơi một mình, không cần nội dung tải thêm và tạo được độ khó bằng tham số thay vì phải vẽ thêm màn.

| Game | Loại | Cách chơi | Công sức | Giai đoạn |
| --- | --- | --- | --- | --- |
| Gộp Số | 2D, DOM | Vuốt để gộp hai ô cùng số | Nhỏ | 1 |
| Dò Mìn | 2D, DOM | Mở ô, cắm cờ, tránh mìn | Nhỏ | 2 |
| Tháp Chồng | 3D | Chạm đúng lúc để xếp khối, phần lệch bị cắt | Nhỏ | 3 |
| Cờ Caro | 2D, DOM | Đánh với máy, đủ 5 quân liên tiếp thì thắng | Vừa | 4 |
| Sudoku | 2D, DOM | Điền số 1 đến 9 | Vừa | 4 |
| Phá Gạch | 2D, Canvas | Đỡ bóng, phá hết gạch | Vừa | 5 |
| Lướt Làn | 3D | Chạy vô tận, đổi 3 làn, nhảy qua vật cản | Vừa | 6 |
| Bi Mê Cung | 3D | Nghiêng bàn để lăn bi tới đích | Lớn | 6 |

### Thông số ba độ khó

Đây là giá trị khởi điểm **(đề xuất)**, chỉnh lại khi chơi thử. Thông số của mỗi game được khóa trước khi gửi game đó cho bạn bè. Sau đó chỉ đổi khi chủ dự án đồng ý, và kỷ lục cũ vẫn được giữ **(đề xuất)**.

| Game | Dễ | Trung bình | Khó | Kỷ lục |
| --- | --- | --- | --- | --- |
| Gộp Số | Lưới 5×5 | Lưới 4×4 | Lưới 4×4, có 1 ô đá cố định | Điểm cao nhất |
| Dò Mìn | 8×10, 10 mìn | 10×16, 25 mìn | 12×22, 50 mìn | Thời gian ngắn nhất |
| Tháp Chồng | Khối chạy 2 đơn vị/giây, lệch dưới 8% vẫn tính khớp | 3 đơn vị/giây, 4% | 4 đơn vị/giây, 3% | Số tầng |
| Cờ Caro | Máy tính 1 nước, 25% đi ngẫu nhiên | Tính trước 2 nước | Tính trước tối đa 4 nước trong 1,5 giây | Chuỗi thắng dài nhất |
| Sudoku | Khoảng 40 số, chỉ cần tìm ô còn một khả năng | Khoảng 32 số, cần loại trừ theo khối và cặp số | Khoảng 26 số, cần kỹ thuật cao hơn mức Trung bình | Thời gian ngắn nhất |
| Phá Gạch | 5 mạng, bóng chậm, thanh đỡ dài | 3 mạng, bóng vừa | 2 mạng, bóng nhanh, thanh đỡ ngắn | Điểm cao nhất |
| Lướt Làn | 10 đến 20 m/giây, vật cản cách 24 m | 14 đến 28 m/giây, cách 22 m | 18 đến 36 m/giây, cách 20 m | Quãng đường |
| Bi Mê Cung | 7×7, không có hố | 11×11, 4 hố | 15×15, 10 hố | Thời gian ngắn nhất |

### Luật chi tiết từng game

Bản gốc chưa nêu các luật dưới đây, nên toàn bộ phần này là **(đề xuất)**. Plan riêng của từng game sẽ dựa vào đây.

**Gộp Số**

- Mỗi nước đi thành công sinh một ô mới: 90% là số 2, 10% là số 4. Nước đi không làm ô nào dịch chuyển thì không tính.
- Một ô chỉ gộp một lần mỗi nước. Điểm cộng thêm bằng giá trị ô vừa tạo.
- Ô đá ở mức Khó nằm ở một ô ngẫu nhiên không phải góc, không di chuyển và chặn các ô khác.
- Đạt 2048 thì báo thắng một lần rồi cho chơi tiếp. Hết nước đi thì kết thúc.
- Hoàn tác lùi một nước, tối đa 3 lần mỗi ván, trả lại cả bàn, điểm và trạng thái ngẫu nhiên. Ván có hoàn tác vẫn tính kỷ lục.
- Lưới 5×5 có thể kéo ván rất dài. Cần đo khi chơi thử, và nếu quá dài thì đổi thông số.

**Dò Mìn**

- Mìn được đặt sau lần mở đầu tiên. Ô đó và tối đa 8 ô xung quanh không có mìn, nên lần mở đầu luôn mở ra một vùng.
- Mở ô số 0 thì tự mở các ô xung quanh. Ô đã cắm cờ không mở được bằng chạm.
- Đồng hồ chạy từ lần mở đầu tiên và dừng khi tạm dừng.
- Thắng khi mở hết ô không có mìn, không cần cắm đủ cờ.
- Có nút chuyển giữa “Mở” và “Cắm cờ”, bên cạnh thao tác chạm giữ.
- Bàn có thể cần đoán ở một số tình huống. Bản đầu chấp nhận điều này.

**Tháp Chồng**

- Khối đầu vuông, cạnh 3 đơn vị. Khối chạy luân phiên theo hai trục.
- Ngưỡng khớp tính theo cạnh khối đầu, không theo khối đang thu nhỏ. Khoảng thời gian bấm khớp ban đầu là khoảng 240, 80 và 45 mili giây cho ba mức.
- Mỗi tầng tăng tốc 1%, tối đa gấp rưỡi tốc độ ban đầu.
- Lệch trong ngưỡng thì khối được đặt thẳng hàng. Lệch ngoài ngưỡng thì phần thừa bị cắt. Không chạm khối dưới thì kết thúc.
- Vị trí thả tính theo thời điểm chạm, không theo khung hình kế tiếp.

**Cờ Caro**

- Bàn bắt đầu 15×15, quân tới sát mép thì mở thêm, tối đa 50×50; một chạm là đặt quân. Từ 5 quân liên tiếp trở lên là thắng, không xét chặn hai đầu.
- Người chơi cầm X và đi trước. Hết ô thì hòa.
- Thắng thì chuỗi tăng 1, hòa thì giữ nguyên, thua thì về 0. Bỏ ván giữa chừng tính là thua ở mức của ván bị bỏ, và phải báo trước.
- Chạm lần đầu để ngắm, chạm lại ô đó hoặc bấm nút “Đặt quân” để đi.
- Phần tính nước đi chạy trong Web Worker. Hết 1,5 giây thì lấy nước tốt nhất đã tìm được.

**Sudoku**

- Tạo sẵn 200 đề mỗi mức khi build. Mỗi đề chỉ có một lời giải và được phân mức bằng bộ giải theo kỹ thuật, không chỉ theo số ô cho sẵn.
- Có ghi chú nháp, xóa ô và hoàn tác không giới hạn.
- Chỉ tô các số trùng nhau trong hàng, cột, khối. Không báo số sai so với lời giải.
- Ưu tiên đề chưa chơi. Chơi hết thì xáo lại.

**Phá Gạch**

- Phá hết gạch thì sang bàn mới, bóng nhanh hơn 5%, tối đa gấp rưỡi. Hết mạng thì kết thúc.
- Mỗi viên gạch được 10 điểm nhân với số thứ tự bàn.
- Kiểu xếp gạch được sinh từ một số mẫu có tham số.
- Góc bay phụ thuộc vị trí chạm trên thanh đỡ và không bao giờ gần ngang, để bóng không kẹt.

**Lướt Làn**

- Tốc độ tăng đều từ mức đầu đến mức cuối trong 1.500 m đầu.
- Đổi một làn mất khoảng 0,18 giây, một cú nhảy khoảng 0,5 giây.
- Bộ sinh vật cản luôn chừa ít nhất một đường đi được từ mọi làn mà người chơi có thể đang đứng.
- Không có xu ở bản đầu. Khối vàng thấp nhảy qua được, khối đỏ phải tránh.

**Bi Mê Cung**

- Mê cung sinh ngẫu nhiên, luôn có đường tới đích không phải đi qua hố.
- Rơi xuống hố thì bi về điểm xuất phát, đồng hồ chạy tiếp.
- Có nút “Đặt lại cân bằng” để lấy tư thế cầm máy hiện tại làm mốc.
- Người chơi từ chối quyền cảm biến thì dùng cách kéo ngón tay, không hỏi lại liên tục.

### Quy tắc chung cho mọi game

- Hàm ngẫu nhiên có hạt giống, trạng thái của nó được lưu cùng ván dở để kiểm thử và khôi phục đúng.
- Logic chạy theo thời gian thật, không theo số khung hình, để máy 60 Hz và 120 Hz chơi như nhau.
- Khi quay lại từ tạm dừng, game thời gian thực đếm ngược 3 giây **(đề xuất)**.

### Bỏ ván giữa chừng

Người chơi bỏ ván khi bấm “Chơi lại từ đầu” hoặc bắt đầu ván mới thay cho ván dở. Về trang chủ thì ván vẫn được giữ, không tính là bỏ. Mỗi game khai báo một trong ba cách xử lý **(đề xuất)**:

| Cách xử lý | Game | Kết quả |
| --- | --- | --- |
| `record` | Gộp Số, Tháp Chồng, Phá Gạch, Lướt Làn | Ghi điểm, số tầng hoặc quãng đường hiện tại như ván đã kết thúc |
| `discard` | Dò Mìn, Sudoku, Bi Mê Cung | Chỉ bỏ ván, không đổi kỷ lục và số ván |
| `loss` | Cờ Caro | Tính một ván thua cho mức của ván bị bỏ, chuỗi thắng hiện tại của mức đó về 0; chuỗi dài nhất giữ nguyên |

Hộp xác nhận nói rõ kết quả nào sẽ xảy ra trước khi người chơi đồng ý.

## Hướng dẫn chơi

Mỗi game có một trang hướng dẫn riêng, gồm hình minh họa, mục tiêu, cách điều khiển và một mẹo. Trang này đủ ngắn để đọc trong một màn hình.

Người chơi mở hướng dẫn từ ba nơi:

- **Lần đầu chơi một game:** tự hiện trước ván đầu tiên, chỉ một lần.
- **Màn chọn độ khó:** nút “Hướng dẫn chơi” dưới nút Chơi.
- **Menu tạm dừng:** đọc xong thì quay lại đúng ván đang chơi, đồng hồ không chạy.

### Nội dung tiếng Việt

| Game | Mục tiêu | Chạm | Bàn phím, chuột | Mẹo |
| --- | --- | --- | --- | --- |
| Gộp Số | Gộp các ô cùng số để được số lớn nhất có thể | Vuốt 4 hướng | Phím mũi tên | Giữ ô lớn nhất ở một góc |
| Dò Mìn | Mở hết các ô không có mìn | Chạm để mở, chạm giữ để cắm hoặc gỡ cờ | Chuột trái mở, chuột phải cắm cờ; mũi tên di chuyển, Enter mở, F cắm cờ | Số bằng đúng số ô chưa mở xung quanh thì các ô đó đều là mìn |
| Tháp Chồng | Xếp tháp cao nhất, khối lệch hẳn ra ngoài là thua | Chạm để thả khối | Phím cách hoặc chuột trái | Nhìn mép khối bên dưới thay vì nhìn khối đang chạy |
| Cờ Caro | Có 5 quân liên tiếp trước máy | Chạm để ngắm, chạm lại để đặt | Chuột trái; mũi tên di chuyển, Enter đặt | Chặn ngay khi máy có 3 quân hở hai đầu |
| Phá Gạch | Phá hết gạch, không để rơi bóng | Kéo ngang thanh đỡ | Mũi tên trái, phải hoặc chuột | Đỡ bóng bằng mép thanh để đổi góc bay |
| Lướt Làn | Chạy xa nhất, không đâm vật cản | Vuốt ngang đổi làn, vuốt lên để nhảy | Mũi tên trái, phải, lên | Khối vàng thấp nhảy qua được, khối đỏ phải tránh |
| Sudoku | Mỗi hàng, cột và khối 3×3 có đủ số 1 đến 9 | Chạm ô, rồi chạm số | Mũi tên và phím số | Bắt đầu từ hàng hoặc khối còn ít ô trống nhất |
| Bi Mê Cung | Lăn bi tới ô xanh, tránh các hố | Nghiêng máy hoặc kéo ngón tay | Phím mũi tên | Nghiêng nhẹ, bi có quán tính |

Trong mọi game, phím Escape mở menu tạm dừng.

### Nội dung tiếng Anh

| Tên tiếng Anh | Goal | Controls (touch) | Keyboard, mouse | Tip |
| --- | --- | --- | --- | --- |
| Number Merge | Merge matching tiles to make the biggest number you can | Swipe in 4 directions | Arrow keys | Keep your biggest tile in a corner |
| Minefield | Open every tile that has no mine | Tap to open, hold to add or remove a flag | Left click opens, right click flags; arrows move, Enter opens, F flags | If a number equals the closed tiles around it, they are all mines |
| Stack Tower | Build the tallest tower; miss the stack and it’s over | Tap to drop the block | Space or left click | Watch the edge below, not the moving block |
| Gomoku | Get 5 in a row before the computer does | Tap to aim, tap again to place | Left click; arrows move, Enter places | Block any open row of 3 right away |
| Brick Breaker | Clear every brick without dropping the ball | Drag the paddle | Left and right arrows, or mouse | Hit the ball with the paddle’s edge to change its angle |
| Lane Rush | Run as far as you can without a crash | Swipe sideways to change lanes, up to jump | Left, right and up arrows | Jump the low yellow blocks, dodge the red ones |
| Sudoku | Fill each row, column and 3×3 box with 1 to 9 | Tap a cell, then a number | Arrows and number keys | Start where the fewest cells are empty |
| Marble Maze | Roll the marble to the green spot, avoid the holes | Tilt your device or drag | Arrow keys | Tilt gently, the marble keeps rolling |

## Mockup giao diện

Từ trang chủ đến lúc vào chơi chỉ mất hai lần chạm: chọn game, rồi bấm Chơi. Lần đầu chơi một game thì thêm trang hướng dẫn. Độ khó lần trước được chọn sẵn. Số liệu trong hình là dữ liệu mẫu.

Các hình được vẽ trước bản cập nhật này. Khi hình khác chữ thì **làm theo chữ**. Mỗi hình có ghi chú những chỗ đã lỗi thời. Hình chỉ có giao diện sáng.

### Luồng chính

Trang chủ đưa ván đang dở lên đầu. Màn chọn độ khó hiện kỷ lục riêng của từng mức. Màn kết quả đặt nút Chơi lại ở vị trí dễ bấm nhất.

![Ba màn hình điện thoại: trang chủ, chọn độ khó và kết quả](images/image-f5d5b849f679743d.png)

Ghi chú cho hình **(đề xuất)**:

- Trang chủ chỉ hiện game đã phát hành, không có thẻ “Sắp có”. Bộ lọc 2D, 3D ẩn cho đến khi có ít nhất 6 game.
- Thẻ game hiện kỷ lục của mức chơi gần nhất.
- Kỷ lục Cờ Caro ghi là “4 trận thắng liên tiếp”, không phải “4 trận thắng”.
- Bấm Chơi khi game đang có ván dở thì hỏi trước khi thay ván cũ.

### Ba game bản đầu

Mọi game dùng chung thanh trên cùng: quay lại, kết quả hiện tại, kỷ lục, tạm dừng. Riêng Tháp Chồng đặt số tầng hiện tại ở giữa màn. Cảnh 3D trong hình được render bằng Three.js với khối hộp và màu trơn, không cần file model.

![Ba game đợt 1: Gộp Số, Dò Mìn và Tháp Chồng](images/image-5c179058aac84c99.png)

Ghi chú cho hình: nút Hoàn tác hiện thêm số lần còn lại. Dò Mìn có thêm nút “Mở” và “Cắm cờ”, ô sát nhau hơn để đủ vùng chạm. Số tầng của Tháp Chồng dùng màu `#16203A` vì chữ trắng trên nền tím không đủ tương phản.

### Game chạy 3D, kỷ lục và cài đặt

Màn Kỷ lục xếp ba độ khó cạnh nhau cho từng game đã chơi.

Màn Cài đặt là nơi đổi ngôn ngữ, giao diện, xuất, nhập dữ liệu và hướng dẫn cài web ra màn hình chính.

![Game Lướt Làn, màn Kỷ lục và màn Cài đặt có chọn ngôn ngữ](images/image-e85b4e192055488a.png)

Ghi chú cho hình **(đề xuất)**:

- Lướt Làn không có xu ở bản đầu.
- Dùng “Trung bình” ở mọi nơi. Bảng Kỷ lục hẹp nên chỉ hiện biểu tượng vạch, kèm nhãn đầy đủ cho trình đọc màn hình. Kỷ lục luôn có đơn vị.
- “Giao diện tối” đổi thành “Giao diện” với ba lựa chọn: Theo máy, Sáng, Tối.
- “Rung khi chạm” chỉ hiện trên máy hỗ trợ. [iPhone chưa hỗ trợ](https://caniuse.com/vibration).
- “Xóa toàn bộ kỷ lục” phải hỏi xác nhận và gợi ý xuất dữ liệu trước.
- Thẻ “Cài ra màn hình chính” làm theo quy trình ở phần Cài web trên iPhone. Câu “Cài đặt để giữ lại” trong hình không đúng.

### Hướng dẫn chơi, menu tạm dừng và bản tiếng Anh

Trang hướng dẫn mở đầu bằng hình minh họa luật chính. Bản tiếng Anh dùng cùng bố cục, chỉ đổi chữ và cách viết số.

![Trang hướng dẫn chơi Dò Mìn, menu tạm dừng và trang chủ tiếng Anh](images/image-be148190df692acf.png)

Ghi chú cho hình: mẹo “Bắt đầu từ góc” đã thay bằng mẹo đọc số, vì lần mở đầu nay luôn mở ra một vùng.

### Trang chủ trên máy tính

Màn hình rộng hiện mọi game đã phát hành, ván đang dở nằm cố định bên trái. Hình dưới là trạng thái khi đủ 8 game.

![Trang chủ trên máy tính với 8 game](images/image-141e876175be4cc7.png)

### Màn dọc trên điện thoại

Manifest đặt `orientation` là `portrait` **(đề xuất)**. Không phải trình duyệt nào cũng theo thiết lập này, nên khi điện thoại nằm ngang, web tạm dừng ván và hiện “Hãy xoay dọc điện thoại”. Xoay lại thì người chơi bấm Chơi tiếp. Hướng dẫn Bi Mê Cung có thêm dòng “Bật khóa xoay màn hình trước khi chơi”, bản tiếng Anh là “Turn on rotation lock before you play”.

### Quy ước thiết kế

| Thành phần | Quy ước |
| --- | --- |
| Biểu tượng độ khó | Ba vạch tăng dần: 1 vạch là Dễ, 2 là Trung bình, 3 là Khó; luôn đi kèm chữ ở nơi cần chọn |
| Màu game | `#FF6B57`, `#FFC53D`, `#19A974`, `#8FD3FF`, `#B9A7FF`; mỗi game một màu bìa, giữ nguyên ở cả hai giao diện |
| Font | Bricolage Grotesque cho tiêu đề và số, Be Vietnam Pro 400 và 600 cho nội dung; tự cắt và tự host |
| Vùng chạm | Tối thiểu 44×44 px, tính cả khe giữa các ô |
| Trợ năng | Phân biệt bằng số hoặc hình, không chỉ bằng màu; mọi game bàn ô dùng được bằng bàn phím và trình đọc màn hình; tắt chuyển động khi máy bật giảm hiệu ứng |

**Bảng màu sáng và tối.** Bản đầu cần giao diện tối **(đã chốt)**. Mã màu tối là **(đề xuất)**, đã tính tương phản theo công thức WCAG. Chữ trên nền và trên thẻ đạt từ 4,5; hình và viền đạt từ 3.

| Vai trò | Sáng | Tối |
| --- | --- | --- |
| Nền | `#EDF2F9` | `#0F1626` |
| Thẻ | `#FFFFFF` | `#1B2540` |
| Chữ chính | `#16203A` | `#EEF2FB` |
| Chữ phụ | `#4B5876` | `#A9B5D0` |
| Nút chính, chữ trắng | `#3867FF` | `#3867FF` |
| Mục đang chọn, liên kết, quân O | `#2F5BE8` | `#8FA8FF` |
| Viền có ý nghĩa | `#7C89A6` | `#6B7A9E` |
| Thành công | `#0B6E4A` | `#4FD1A0` |
| Nguy hiểm, quân X | `#C62F1D` | `#FF8A7A` |
| Ô Dò Mìn chưa mở | `#128A5E`, cờ trắng | `#2FB885`, cờ `#0F1626` |

- Mặc định theo cài đặt của máy. Lựa chọn của người chơi được áp dụng trước khi vẽ trang để không chớp màu.
- Bàn Cờ Caro dùng màu thẻ thay cho xanh nhạt, vì quân X và O trên xanh nhạt không đủ tương phản. Bìa game giữ màu cũ.
- Cảnh 3D giữ nguyên màu ở cả hai giao diện. Chỉ thanh trên cùng và hộp thoại đổi theo.

**Vùng chạm của game bàn ô (đề xuất).** Mức nhỏ nhất cần hỗ trợ là màn rộng 360 px.

| Bàn | Cách xử lý |
| --- | --- |
| Dò Mìn Dễ, 8 cột | Vừa màn: 8 × 44 = 352 px |
| Dò Mìn Trung bình và Khó | Giữ ô 44 px, kéo bảng để xem phần còn lại |
| Cờ Caro, 15 cột | Ngoại lệ: ô khoảng 23 px để thấy cả bàn, bù lại bằng bước ngắm rồi mới đặt |
| Sudoku, 9 cột | Ngoại lệ: ô khoảng 39 px; chạm nhầm ô không mất gì, bàn phím số đủ 44 px |

## Kiến trúc

```mermaid
flowchart TD
  CF["Cloudflare Workers Static Assets<br/>chỉ phục vụ file tĩnh"]
  subgraph B["Trình duyệt của người chơi"]
    SW["Service worker<br/>cache toàn bộ file"]
    APP["Khung ứng dụng (Preact)<br/>trang chủ, chọn độ khó, kết quả, kỷ lục, cài đặt"]
    HOST["Game host<br/>nạp game, tạm dừng, lưu, dọn dẹp"]
    ST["Storage service<br/>nơi duy nhất đọc và ghi dữ liệu"]
    DB[("IndexedDB<br/>kỷ lục, ván dở, cài đặt")]
    DOM["Game bàn ô (DOM)<br/>Gộp Số, Dò Mìn, Cờ Caro, Sudoku"]
    CV["Phá Gạch (Canvas 2D)"]
    TD["Game 3D (Three.js)<br/>Tháp Chồng, Lướt Làn, Bi Mê Cung"]
  end
  CF -->|"chỉ khi có mạng: lần đầu và khi có bản mới"| SW
  SW --> APP
  APP --> HOST
  APP --> ST
  HOST --> ST
  ST <--> DB
  HOST --> DOM
  HOST --> CV
  HOST --> TD
```

Sơ đồ này thay cho hình trong bản gốc, vốn còn ghi Phaser.

Khung ứng dụng không biết luật của từng game. Thông tin mà khung cần trước khi nạp game nằm trong `games.ts`. Phần còn lại nằm trong module tải trễ. Thêm game mới chỉ cần thêm một thư mục và một mục trong `games.ts`.

```ts
type Locale = 'vi' | 'en';
type Difficulty = 'easy' | 'medium' | 'hard';
type Metric = 'score' | 'timeMs' | 'distance' | 'streak' | 'floors';
type Outcome = 'won' | 'lost' | 'draw' | 'ended';   // 'ended': game không có thắng thua

// games.ts, luôn được tải
interface GameDefinition {
  id: string;                       // 'gop-so'
  kind: '2d' | '3d';
  name: Record<Locale, string>;
  cover: string;
  metric: Metric;
  better: 'higher' | 'lower';       // Dò Mìn, Sudoku, Bi Mê Cung: 'lower'
  saveVersion: number;              // chỉ tăng khi định dạng ván dở thay đổi
  onAbandon: 'record' | 'discard' | 'loss';  // khung xử lý được mà không cần nạp game
  loadHelp(): Promise<Record<Locale, HelpContent>>;  // thiếu một ngôn ngữ là lỗi build
  load(): Promise<GameModule>;
}

interface GameModule {
  mount(el: HTMLElement, ctx: GameContext): Promise<GameInstance>;
  // bắt buộc có khi saveVersion > 1; null: không chuyển được
  migrateSave?(state: unknown, fromVersion: number): unknown | null;
}

interface HelpContent {
  illustration: ComponentType;
  goal: string;
  touch: { action: string; result: string }[];
  keyboard: { action: string; result: string }[];
  tip: string;
}

interface GameContext {
  locale: Locale;
  difficulty: Difficulty;
  seed: number;
  savedState?: unknown;
  settings: Settings;
  audio: AudioService;              // dùng chung một AudioContext
  onScore(value: number): void;     // cập nhật thanh trên cùng
  onSave(): void;                   // báo có thay đổi cần lưu
  onEnd(result: { value: number; outcome: Outcome }): void;
  onError(error: unknown): void;    // khung hiện màn lỗi có nút thử lại
}

interface GameInstance {
  getState(): unknown | null;       // null: chưa có gì để lưu
  pause(): void;
  resume(): void;
  destroy(): void;                  // bắt buộc dọn canvas, bộ nhớ, sự kiện
}
```

- Khung gọi `getState()` khi nhận `onSave`, khi tạm dừng và khi trang bị ẩn.
- Logic của game giữ thời gian đã chơi. Khung chỉ hiển thị.
- Khi nhận `onEnd`, khung ghi kỷ lục và xóa ván dở trong cùng một transaction.
- Ván thua của game tính thời gian vẫn tăng số ván, nhưng không được xét kỷ lục.
- “Chơi lại từ đầu” là xử lý ván cũ theo `onAbandon`, gọi `destroy()`, rồi `mount()` với hạt giống mới.
- Ván dở lưu kèm giá trị gần nhất từ `onScore`. Nhờ vậy khung xử lý được ván bị bỏ ngay ở màn chọn độ khó, không cần nạp game.

```text
src/
  app/        trang chủ, chọn độ khó, kết quả, kỷ lục, cài đặt
  core/       game host, storage, âm thanh, giao diện sáng tối, đăng ký service worker
  i18n/       vi.ts · en.ts cho phần khung
  games/
    gop-so/   logic.ts · difficulty.ts · view.tsx · help.tsx · vi.ts · en.ts · index.ts
    do-min/
    thap-chong/   dùng scene.ts thay cho view.tsx
  games.ts    danh sách GameDefinition
```

Tách `logic.ts` khỏi phần vẽ để kiểm thử luật chơi mà không cần giao diện. Phần bàn ô dùng chung chỉ được tách ra ở Dò Mìn, khi đã có hai game thật để so sánh.

### Định tuyến

Dùng định tuyến bằng hash, ví dụ `/#/gop-so` **(đề xuất)**. Mọi địa chỉ đều mở cùng một file `index.html`, nên không cần chế độ single-page application của Cloudflare. Chế độ đó trả HTML cho cả file JS không còn tồn tại, làm hỏng cache khi phát hành bản mới. Nút quay lại của máy ở giữa ván thì mở menu tạm dừng.

### Cách hoạt động offline

1. Lần đầu mở web, trang chủ hiện ngay, service worker tải toàn bộ game ở nền.
2. Trong lúc tải, trang chủ ghi “Đang tải để chơi offline”. Tải lỗi thì ghi rõ và cho thử lại.
3. Tải xong mới đổi thành “Sẵn sàng offline”. Những lần mở sau, web kiểm lại service worker và cache trước khi hiện dòng này.
4. Những lần sau, mọi file lấy từ cache, có mạng hay không đều như nhau.
5. Khi có bản mới, tải ở nền rồi hỏi người chơi trước khi áp dụng.

Các điểm phải làm đúng:

- Workbox mặc định chỉ cache JS, WASM, CSS và HTML. Phải khai báo thêm font, SVG, WebP, PNG, JSON và âm thanh.
- File trên 2 MiB sẽ không được cache. Giữ Three.js trong chunk riêng.
- Chỉ hỏi cập nhật ở trang chủ hoặc màn kết quả, không hỏi giữa ván. Tab khác đang chơi phải lưu ván trước khi tải lại.
- Nếu `import()` lỗi, hiện màn “Có bản mới, hãy tải lại” thay vì màn trắng.

### Hai ngôn ngữ

Web có tiếng Việt và tiếng Anh, đổi ngay trong Cài đặt mà không cần tải lại trang.

- **Ngôn ngữ ban đầu:** máy dùng tiếng Việt thì hiện tiếng Việt, còn lại hiện tiếng Anh. Lựa chọn của người chơi được lưu lại.
- **Cách làm:** hai file `vi.ts` và `en.ts` cho phần khung, mỗi game thêm một cặp file riêng. TypeScript báo lỗi khi build nếu một bên thiếu chuỗi, nên không cần thư viện i18n.
- **Số, ngày và số nhiều:** dùng `Intl`, ví dụ 5.684 trong tiếng Việt và 5,684 trong tiếng Anh; “1 floor” và “2 floors”.
- **Trình đọc màn hình:** đổi thuộc tính `lang` của trang theo ngôn ngữ.
- **Offline:** cả hai ngôn ngữ đều nằm trong gói cache.
- **Kỷ lục:** lưu số thô, không lưu chữ, nên đổi ngôn ngữ không ảnh hưởng.
- **Bố cục:** kiểm tra cả hai bản, vì độ dài chữ khác nhau.

### Âm thanh

Chủ dự án đã chốt: chỉ có hiệu ứng ngắn, không có nhạc nền, âm được tạo bằng code (`tone()` của khung), không tải file âm thanh. Âm thanh bật sau lần chạm đầu tiên, khôi phục ở lần chạm kế tiếp nếu bị cuộc gọi ngắt, và mọi tín hiệu bằng âm đều có dấu hiệu bằng hình.

## Lưu dữ liệu trên thiết bị

Mọi dữ liệu nằm trong một database IndexedDB tên `zochoi`, gồm bốn bảng.

| Bảng | Khóa | Nội dung |
| --- | --- | --- |
| `records` | `[gameId, difficulty]` | Kỷ lục, ngày đạt, số ván, số ván thắng, chuỗi thắng hiện tại |
| `saves` | `gameId` | Ván đang chơi, để bấm “Chơi tiếp”; mỗi game một ván |
| `settings` | `key` | Ngôn ngữ, âm thanh, rung, giao diện, chất lượng 3D |
| `meta` | `key` | Phiên bản dữ liệu, ngày sao lưu gần nhất, game nào đã xem hướng dẫn, mức chơi gần nhất, đề Sudoku đã chơi |

```ts
interface GameRecord {
  gameId: string;
  difficulty: Difficulty;
  best: number | null;              // đơn vị theo metric trong games.ts
  achievedAt: number | null;
  plays: number;
  wins: number;
  currentStreak: number;            // chỉ Cờ Caro dùng, game khác là 0
}

interface GameSave {
  gameId: string;
  difficulty: Difficulty;
  saveVersion: number;              // cũ hơn saveVersion của game thì gọi migrateSave
  value: number;                    // giá trị gần nhất từ onScore, dùng cho onAbandon
  state: unknown;
  updatedAt: number;
}
```

### Khi nào dữ liệu có thể mất

- **Safari:** xóa IndexedDB, localStorage và cache của service worker [sau 7 ngày có dùng Safari](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) mà không chạm hay gõ phím trên web. Web đã cài ra màn hình chính [được miễn quy định này](https://webkit.org/tracking-prevention/).
- **Cài web trên iPhone:** web đã cài có kho dữ liệu mới, [không chia sẻ gì với Safari](https://web.dev/articles/storage-for-the-web). Dữ liệu cũ không mất ngay nhưng không hiện trong web vừa cài.
- **Máy đầy bộ nhớ:** trình duyệt có thể xóa bớt dữ liệu. Gọi `navigator.storage.persist()` để xin giữ lại; [WebKit tự quyết định có cấp hay không](https://webkit.org/blog/14403/updates-to-storage-policy/).
- **Đổi địa chỉ web:** dữ liệu gắn với tên miền, nên đổi tên miền là bắt đầu lại từ đầu.
- **Người chơi tự xóa dữ liệu duyệt web hoặc đổi máy:** chỉ còn cách khôi phục từ file sao lưu.

### Cài web trên iPhone

Quy trình này là **(đề xuất)** và phải thử trên iPhone thật ở Giai đoạn 1.

1. Gợi ý cài hiện sớm, ngay sau ván đầu tiên, và bỏ qua được. Nội dung nói rõ web đã cài bắt đầu với dữ liệu trống.
2. Nếu đã có kỷ lục, màn hướng dẫn gồm ba bước: xuất dữ liệu, thêm vào màn hình chính, mở web vừa cài rồi nhập dữ liệu.
3. Web vừa cài và còn trống thì hiện “Đã chơi trên Safari? Nhập dữ liệu”.
4. Nhắc mở web vừa cài khi còn mạng và chờ thấy “Sẵn sàng offline”.

Trên Android, dữ liệu dự kiến vẫn còn sau khi cài từ Chrome. Điều này cũng cần xác nhận trên máy thật.

Bạn bè có thể mở liên kết ngay trong Zalo hoặc Messenger. Trình duyệt bên trong các ứng dụng này có thể không cài được web và không giữ chung dữ liệu. Nếu thử trên máy thật thấy đúng vậy, web hiện dòng “Mở bằng Safari hoặc Chrome để lưu kỷ lục” **(đề xuất)**.

### Sao lưu và khôi phục

- **Xuất dữ liệu:** một file JSON gồm kỷ lục, ván dở, cài đặt và phiên bản dữ liệu.
- **Nhập dữ liệu:** giữ kỷ lục tốt hơn. Số ván và số ván thắng lấy giá trị lớn hơn, không cộng dồn, để nhập hai lần không bị nhân đôi. Chuỗi thắng hiện tại, ván dở và cài đặt chỉ lấy từ file khi máy chưa có.
- **Kiểm tra file:** kiểm cấu trúc, phiên bản, mã game và kiểu số trước khi ghi. Sai thì báo lỗi và không đổi gì. Ghi toàn bộ trong một transaction.

### Khi nào lưu

- Game theo lượt lưu sau mỗi nước đi.
- Game thời gian thực lưu mỗi 5 giây, khi tạm dừng và khi trang bị ẩn (`visibilitychange`) **(đề xuất)**.
- Gọi `persist()` khi web chạy ở chế độ đã cài, hoặc sau kỷ lục đầu tiên trên trình duyệt khác Safari. Không gọi lúc vừa mở trang.
- Ván dở phải sống qua bản cập nhật **(đề xuất)**. Sau khi đã gửi web cho bạn bè, mỗi lần tăng `saveVersion` phải kèm `migrateSave` và kiểm thử với ván của phiên bản trước. Nếu không chuyển được, khung xử lý ván đó theo `onAbandon` rồi báo cho người chơi, không xóa im lặng. Riêng Cờ Caro thì chỉ bỏ ván, không tính thua, vì đây không phải lỗi của người chơi.
- Nếu không mở được IndexedDB, vẫn cho chơi và báo “Kỷ lục sẽ không được lưu”.

Kỷ lục nằm trên máy nên người chơi có thể tự sửa. Điều này không sao khi chưa có bảng xếp hạng chung.

## Triển khai trên Cloudflare gói free

Dùng **Workers Static Assets** và không viết Worker script. Khi đó mọi lượt truy cập đều là file tĩnh, loại [miễn phí và không giới hạn](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

| Giới hạn gói free | Mức | Dự án này |
| --- | --- | --- |
| [Số file mỗi phiên bản](https://developers.cloudflare.com/workers/platform/limits/) | 20.000 | Dự kiến dưới 200 |
| [Dung lượng mỗi file](https://developers.cloudflare.com/workers/platform/limits/) | 25 MiB | File lớn nhất là Three.js, dưới 1 MB chưa nén |
| Lượt gọi Worker | 100.000 mỗi ngày | 0, vì không có script |

Bản đầu dùng địa chỉ `workers.dev` miễn phí **(đề xuất)**. Nếu muốn tên miền riêng thì nên mua **trước khi** gửi web cho bạn bè, vì đổi địa chỉ sau đó làm mọi người phải xuất và nhập lại dữ liệu. Tên miền riêng phải dùng nameserver của Cloudflare, nếu không thì [phải chọn Pages](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/).

```jsonc
// wrangler.jsonc
{
  "name": "zochoi",
  "compatibility_date": "2026-12-29",
  "assets": {
    "directory": "./dist"
    // Không đặt not_found_handling: file thiếu phải trả về 404
  }
}
```

Không dùng file `_headers` như bản gốc. Quy tắc `immutable` cho `/assets/*` áp dụng cả cho phản hồi 404, nên một lần tải hụt có thể bị trình duyệt giữ cả năm. Mặc định của Cloudflare là [`max-age=0, must-revalidate` kèm ETag](https://developers.cloudflare.com/workers/static-assets/headers/), đủ an toàn cho cả `sw.js`. Service worker đã giữ file trên máy nên bỏ `immutable` hầu như không làm web chậm đi.

Quy trình phát hành: đẩy code lên GitHub, chạy test, `vite build`, kiểm dung lượng, deploy lên bản thử, qua cổng trên máy thật, rồi deploy bản chính bằng tay. Sau mỗi lần phát hành, gọi thử `sw.js` và một file không tồn tại trong `/assets/`: `sw.js` phải có `must-revalidate`, file thiếu phải trả 404 và không được có `immutable`.

### Bản thử và bản chính

Dùng hai Worker tĩnh riêng **(đề xuất)**:

| Worker | Khi nào deploy | Dùng để |
| --- | --- | --- |
| `zochoi-thu` | Tự động khi đẩy code và test đạt | Thử trên điện thoại thật, chạy cổng kiểm tra |
| `zochoi` | Bằng tay, sau khi qua cổng | Bản gửi cho bạn bè |

Hai bản khác địa chỉ nên dữ liệu tách nhau. Bản thử có tên “Zô Chơi (thử)” và icon khác để không cài nhầm. Chủ dự án cần tạo token Cloudflare và lưu trong GitHub Secrets để deploy tự động.

Web có thẻ `noindex` và có ảnh xem trước khi gửi liên kết, vì chỉ chia sẻ cho bạn bè **(đề xuất)**.

## Chiến lược phát triển

Mỗi giai đoạn kết thúc bằng một bản chơi được trên điện thoại thật. Khung không làm tách riêng mà làm cùng Gộp Số, để interface chung được kiểm chứng bằng một game thật.

| Giai đoạn | Làm gì | Xong khi |
| --- | --- | --- |
| 1. Khung và Gộp Số | Trang chủ, định tuyến, hai ngôn ngữ, sáng và tối, IndexedDB, xuất và nhập, PWA, cập nhật, deploy; Gộp Số đủ 3 mức | Cổng chung đạt; chuyển được kỷ lục từ Safari sang web đã cài trên iPhone |
| 2. Dò Mìn | Game thứ hai; tách phần bàn ô dùng chung; bàn kéo được | Cổng chung đạt; chơi hết mức Khó trên điện thoại mà không phải phóng to trang |
| 3. Tháp Chồng và phát hành | Game 3D đầu tiên, dọn bộ nhớ, chất lượng tự động, khóa thông số 3 game, rồi gửi cho bạn bè | Cổng chung và cổng 3D đạt, kể cả trên một máy Android tầm thấp mượn thêm **(đề xuất)**; bản đầu có 3 game |
| 4. Cờ Caro, rồi Sudoku | Web Worker, bộ tạo đề; sửa theo góp ý của bạn bè trước | Mỗi game xong thì phát hành riêng |
| 5. Phá Gạch | Bản thử Canvas 2D, rồi quyết định có cần engine không | Đạt 60 fps trên hai máy thật |
| 6. Lướt Làn, rồi Bi Mê Cung | Hai game 3D còn lại, cảm biến nghiêng để cuối | Cổng chung và cổng 3D đạt; đủ 8 game |

Mỗi game có một plan riêng, viết sau khi tài liệu này được duyệt. Sau Giai đoạn 3, thứ tự có thể đổi theo góp ý của bạn bè.

### Cổng chung trên máy thật

Chạy trên một iPhone và một Android trước khi sang giai đoạn sau:

1. Cài web, bật chế độ máy bay, khởi động lại máy, mở được mọi game.
2. Chơi trọn một ván ở cả ba mức, ở cả hai giao diện và hai ngôn ngữ.
3. Đóng web giữa ván rồi mở lại, ván dở còn đúng.
4. Phát hành một bản mới trong lúc đang chơi: ván không bị cắt, sau đó cập nhật được.
5. Xuất rồi nhập dữ liệu trên cùng máy và sang máy kia.
6. Nhận cuộc gọi hoặc khóa màn hình giữa ván: đồng hồ dừng, âm thanh trở lại.
7. Để ván dở từ bản trước, cập nhật, rồi chơi tiếp được.
8. Xoay ngang giữa ván: ván tạm dừng và có lời nhắc.
9. Vuốt, chạm giữ không làm cuộn trang, chọn chữ hay quay lại ngoài ý muốn; không có nút nào bị tai thỏ hoặc thanh dưới che.

### Cổng 3D

1. Vào ra game 20 lần: iPhone không tự tải lại trang; trên Chrome, không còn canvas nào trong trang và bộ nhớ heap sau khi dọn rác lệch dưới 10%.
2. Giữ tối thiểu 30 fps trong 5 phút trên cả hai máy.
3. Chuyển sang ứng dụng khác 1 phút rồi quay lại, cảnh vẽ lại bình thường.

### Kiểm thử tự động

- **Vitest:** luật chơi, ngẫu nhiên theo hạt giống, ba cách bỏ ván, chuyển đổi ván dở cũ, gộp dữ liệu khi nhập, từ chối file hỏng.
- **Playwright:** mất mạng, mở từng game, cập nhật với hai tab, bàn phím, sáng và tối. Playwright không thay được việc thử trên iPhone thật.
- **CI:** ngân sách trang chủ và toàn gói, thiếu chuỗi dịch, tương phản của bảng màu.

## Rủi ro kỹ thuật

| Rủi ro | Cách xử lý |
| --- | --- |
| Người chơi iPhone tưởng mất kỷ lục sau khi cài web | Quy trình xuất và nhập ở phần Cài web trên iPhone; thử ở Giai đoạn 1 |
| Người chơi kẹt ở bản cũ hoặc gặp màn trắng khi cập nhật | `sw.js` luôn được kiểm lại với server, file thiếu trả 404 và không bị cache lâu, thông báo “Có bản mới” khi không ở giữa ván |
| Game 3D nóng máy, tụt fps | Giới hạn pixel ratio ở 2, tự giảm chất lượng khi fps trung bình 2 giây dưới 30 và không tự tăng lại trong ván, dừng vẽ khi tab ẩn |
| Rò rỉ bộ nhớ khi đổi game | Bắt buộc mỗi game có `destroy()`: hủy sự kiện, vòng lặp, `dispose()` geometry, material, texture và renderer |
| Trình duyệt thu hồi WebGL khi web ở nền | Nghe sự kiện mất context, tạm dừng, dựng lại cảnh từ `getState()` |
| iPhone chặn âm thanh | Chỉ bật âm thanh sau lần chạm đầu tiên |
| Bi Mê Cung cần cảm biến nghiêng | iPhone phải xin quyền; quy đổi trục theo hướng màn hình; luôn có cách điều khiển bằng kéo ngón tay |
| Hiệu ứng game bàn ô giật vì dùng DOM | Chỉ chuyển động bằng `transform` và `opacity`; thử bàn Dò Mìn 264 ô trên máy thật ở Giai đoạn 2 |

## Phần người xây tự quyết

Người xây được tự chọn, miễn là giữ các mục tiêu và cổng kiểm tra ở trên:

- Cấu trúc bên trong từng game, cách chia component và cách quản lý trạng thái.
- Thời lượng và kiểu chuyển động, màu từng ô của Gộp Số ở giao diện tối, góc máy quay 3D.
- Thuật toán của máy trong Cờ Caro, bộ tạo đề Sudoku, bộ sinh mê cung và vật cản.
- Công cụ cắt font, định dạng âm thanh, cách đo dung lượng trong CI.
- Số liệu cân bằng trong lúc chơi thử, trước khi khóa thông số. Nếu đổi luật hoặc cách tính kỷ lục thì phải hỏi chủ dự án.

## Điểm chủ dự án cần xác nhận

1. **Tên miền:** dùng `workers.dev` hay tên miền riêng? Cần trả lời trước khi gửi bản đầu cho bạn bè.
2. **Âm thanh:** đã chốt: hiệu ứng tạo bằng code, không nhạc nền, không dùng file âm thanh.
3. **Luật chơi:** các luật đề xuất, nhất là Cờ Caro không xét chặn hai đầu và Gộp Số có 3 lần hoàn tác.
4. **Giao diện tối:** bảng màu và lựa chọn mặc định theo máy.
5. **Khóa thông số độ khó:** khóa trước khi gửi bạn bè, sau đó chỉ đổi khi bạn đồng ý và giữ kỷ lục cũ.
6. **Phiên bản tối thiểu:** iOS 16.4 và Chrome Android 111 có đủ cho điện thoại của bạn bè không? Bạn có mượn được một máy Android tầm thấp để thử trước khi gửi không?
7. **Bỏ ván giữa chừng:** ba cách xử lý, nhất là Cờ Caro tính thua.
