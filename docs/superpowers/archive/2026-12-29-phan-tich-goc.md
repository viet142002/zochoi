# Web game offline: phân tích và thiết kế

Dec 29, 2026 · @Nguyễn Quốc Việt

## Tóm tắt

Dùng **Phaser 4** cho game 2D, **Three.js** cho game 3D, đóng gói thành PWA và đưa lên **Cloudflare Workers Static Assets**. Web không cần server nên gói free là đủ. Tên web là Zô Chơi, viết không dấu là zochoi.

- **8 game đề xuất:** 5 game 2D và 3 game 3D. Bản đầu tiên chỉ làm 3 game: Gộp Số, Dò Mìn, Tháp Chồng.
- **Độ khó:** game nào cũng có Dễ, Trung bình, Khó. Mỗi mức có kỷ lục riêng, mỗi game có một trang hướng dẫn chơi.
- **Dữ liệu:** kỷ lục, ván đang chơi và cài đặt nằm trong IndexedDB trên máy người chơi, có thể xuất ra file để sao lưu.
- **Rủi ro lớn nhất:** Safari xóa dữ liệu của web sau 7 ngày không dùng. Cài web ra màn hình chính thì tránh được.

## Yêu cầu và phạm vi

Người chơi mở web một lần khi có mạng, sau đó chơi được toàn bộ game khi mất mạng.

| Yêu cầu | Cách biết là đạt |
| --- | --- |
| Chơi offline | Bật chế độ máy bay, mở lại web, vào được mọi game |
| 3 độ khó mỗi game | Chọn mức trước khi chơi; kỷ lục tách theo mức |
| Lưu trên thiết bị | Đóng trình duyệt rồi mở lại, kỷ lục và ván dở vẫn còn |
| Chạy trên điện thoại và máy tính | Chơi được bằng chạm, chuột và bàn phím |
| Mượt | 60 fps với game 2D, tối thiểu 30 fps với game 3D trên điện thoại tầm trung |
| Tải nhẹ | Trang chủ dưới 150 KB gzip; toàn bộ gói offline dưới 3 MB |

Bản đầu tiên không có tài khoản, bảng xếp hạng online, chơi nhiều người và quảng cáo, vì những phần này cần server.

## Chọn công nghệ

### Framework 2D: Phaser 4

Phaser có sẵn scene, input, âm thanh, tween và vật lý, nên mỗi game chỉ còn phần luật chơi. Đổi lại, nó nặng nhất trong ba lựa chọn.

| Thư viện | Phiên bản npm | Dung lượng gzip | Có sẵn cho game | Kết luận |
| --- | --- | --- | --- | --- |
| [Phaser](https://www.npmjs.com/package/phaser) | 4.3.0 | 427 KB | Scene, input, âm thanh, tween, vật lý | **Chọn** |
| [PixiJS](https://www.npmjs.com/package/pixi.js) | 8.24.0 | 286 KB | Chỉ vẽ hình; âm thanh, vật lý, scene phải tự ghép | Hợp khi cần hiệu ứng riêng |
| [KAPLAY](https://www.npmjs.com/package/kaplay) | 3001.0.19 | 69 KB | Khá đủ, cộng đồng nhỏ hơn | Hợp với game rất nhỏ |

Dung lượng đo ngày 29/12/2026: import cả thư viện, đóng gói bằng esbuild, nén gzip mức 9. PixiJS thực tế sẽ nhẹ hơn nếu chỉ import phần cần dùng.

427 KB chấp nhận được vì file chỉ tải một lần, chỉ tải khi cần, rồi nằm trong cache. Riêng **Sudoku nên làm bằng DOM**: lưới ô nhập số không cần canvas, chữ nét hơn và trình đọc màn hình đọc được.

### Game 3D: Three.js, không kèm thư viện vật lý

Three.js 0.188.0 chiếm khoảng 137 KB gzip với một cảnh cơ bản. Ba game 3D đề xuất chỉ cần va chạm hộp và hình tròn, tự viết vài chục dòng là đủ. Khi có game cần vật lý thật thì mới thêm Rapier.

### Phần còn lại

| Việc | Chọn | Lý do |
| --- | --- | --- |
| Ngôn ngữ, build | TypeScript, Vite 8 | Tách code theo từng game bằng `import()` |
| Giao diện ngoài game | Preact | Cú pháp như React nhưng rất nhẹ |
| Offline | vite-plugin-pwa 2 (Workbox) | Tự sinh service worker và danh sách file cache |
| Lưu dữ liệu | IndexedDB qua `idb` | Bất đồng bộ, lưu được ván đang chơi |
| Kiểm thử | Vitest, Playwright | Vitest cho luật chơi, Playwright cho kịch bản mất mạng |

## Game đề xuất

Tám game dưới đây đều chơi một mình, ván ngắn, không cần nội dung tải thêm và tạo được độ khó bằng tham số thay vì phải vẽ thêm màn.

| Game | Loại | Cách chơi | Công sức | Đợt |
| --- | --- | --- | --- | --- |
| Gộp Số | 2D | Vuốt để gộp hai ô cùng số | Nhỏ | 1 |
| Dò Mìn | 2D | Mở ô, cắm cờ, tránh mìn | Nhỏ | 1 |
| Tháp Chồng | 3D | Chạm đúng lúc để xếp khối, phần lệch bị cắt | Nhỏ | 1 |
| Cờ Caro | 2D | Đánh với máy, đủ 5 quân liên tiếp thì thắng | Vừa | 2 |
| Phá Gạch | 2D | Đỡ bóng, phá hết gạch | Vừa | 2 |
| Lướt Làn | 3D | Chạy vô tận, đổi 3 làn, nhảy qua vật cản | Vừa | 2 |
| Sudoku | 2D (DOM) | Điền số 1 đến 9 | Vừa | 3 |
| Bi Mê Cung | 3D | Nghiêng bàn để lăn bi tới đích | Lớn | 3 |

Đợt 1 chọn ba game nhỏ nhất nhưng thử đủ cả hai engine, thao tác vuốt, chạm và chạm giữ.

### Thông số ba độ khó

Đây là giá trị khởi điểm, cần chỉnh lại sau khi chơi thử.

| Game | Dễ | Trung bình | Khó | Kỷ lục |
| --- | --- | --- | --- | --- |
| Gộp Số | Lưới 5×5 | Lưới 4×4 | Lưới 4×4, có 1 ô đá cố định | Điểm cao nhất |
| Dò Mìn | 8×10, 10 mìn | 10×16, 25 mìn | 12×22, 50 mìn | Thời gian ngắn nhất |
| Tháp Chồng | Khối chạy 2 đơn vị/giây, lệch dưới 8% vẫn tính khớp | 3 đơn vị/giây, 4% | 4 đơn vị/giây, 2% | Số tầng |
| Cờ Caro | Máy tính 1 nước, 25% đi ngẫu nhiên | Tính trước 2 nước | Tính trước 4 nước, tối đa 1,5 giây | Chuỗi thắng |
| Phá Gạch | 5 mạng, bóng chậm, thanh đỡ dài | 3 mạng, bóng vừa | 2 mạng, bóng nhanh, thanh đỡ ngắn | Điểm cao nhất |
| Lướt Làn | 10 đến 20 m/giây, vật cản cách 24 m | 14 đến 28 m/giây, cách 22 m | 18 đến 36 m/giây, cách 20 m | Quãng đường |
| Sudoku | 40 số cho sẵn | 32 số | 26 số | Thời gian ngắn nhất |
| Bi Mê Cung | 7×7, không có hố | 11×11, 4 hố | 15×15, 10 hố | Thời gian ngắn nhất |

Ba điểm cần giữ khi làm:

- **Dò Mìn:** đặt mìn sau lần chạm đầu tiên để người chơi không thua ngay.
- **Cờ Caro:** chạy phần tính nước đi trong Web Worker để giao diện không đứng.
- **Sudoku:** tạo sẵn bộ đề khi build và kiểm tra mỗi đề chỉ có một lời giải.

Không nên làm game xếp khối rơi mang tên hoặc hình thức của Tetris, vì đó là thương hiệu được bảo hộ.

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
| Dò Mìn | Mở hết các ô không có mìn | Chạm để mở, chạm giữ để cắm cờ | Chuột trái mở, chuột phải cắm cờ | Ô đầu tiên luôn an toàn, nên bắt đầu từ góc |
| Tháp Chồng | Xếp tháp cao nhất, khối lệch hẳn ra ngoài là thua | Chạm để thả khối | Phím cách | Nhìn mép khối bên dưới thay vì nhìn khối đang chạy |
| Cờ Caro | Có 5 quân liên tiếp trước máy | Chạm vào ô | Chuột trái | Chặn ngay khi máy có 3 quân hở hai đầu |
| Phá Gạch | Phá hết gạch, không để rơi bóng | Kéo ngang thanh đỡ | Mũi tên trái, phải hoặc chuột | Đỡ bóng bằng mép thanh để đổi góc bay |
| Lướt Làn | Chạy xa nhất, không đâm vật cản | Vuốt ngang đổi làn, vuốt lên để nhảy | Mũi tên trái, phải, lên | Khối vàng thấp nhảy qua được, khối đỏ phải tránh |
| Sudoku | Mỗi hàng, cột và khối 3×3 có đủ số 1 đến 9 | Chạm ô, rồi chạm số | Mũi tên và phím số | Bắt đầu từ hàng hoặc khối còn ít ô trống nhất |
| Bi Mê Cung | Lăn bi tới ô xanh, tránh các hố | Nghiêng máy hoặc kéo ngón tay | Phím mũi tên | Nghiêng nhẹ, bi có quán tính |

### Nội dung tiếng Anh

| Tên tiếng Anh | Goal | Controls (touch) | Tip |
| --- | --- | --- | --- |
| Number Merge | Merge matching tiles to make the biggest number you can | Swipe in 4 directions | Keep your biggest tile in a corner |
| Minefield | Open every tile that has no mine | Tap to open, hold to flag | The first tile is always safe, so start in a corner |
| Stack Tower | Build the tallest tower; miss the stack and it’s over | Tap to drop the block | Watch the edge below, not the moving block |
| Gomoku | Get 5 in a row before the computer does | Tap a square | Block any open row of 3 right away |
| Brick Breaker | Clear every brick without dropping the ball | Drag the paddle | Hit the ball with the paddle’s edge to change its angle |
| Lane Rush | Run as far as you can without a crash | Swipe sideways to change lanes, up to jump | Jump the low yellow blocks, dodge the red ones |
| Sudoku | Fill each row, column and 3×3 box with 1 to 9 | Tap a cell, then a number | Start where the fewest cells are empty |
| Marble Maze | Roll the marble to the green spot, avoid the holes | Tilt your device or drag | Tilt gently, the marble keeps rolling |

## Mockup giao diện

Từ trang chủ đến lúc vào chơi chỉ mất hai lần chạm: chọn game, rồi bấm Chơi. Độ khó lần trước được chọn sẵn. Số liệu trong hình là dữ liệu mẫu.

### Luồng chính

Trang chủ đưa ván đang dở lên đầu. Màn chọn độ khó hiện kỷ lục riêng của từng mức. Màn kết quả đặt nút Chơi lại ở vị trí dễ bấm nhất.

![Ba màn hình điện thoại: trang chủ, chọn độ khó và kết quả](../../images/image-f5d5b849f679743d.png)

### Ba game đợt 1

Mọi game dùng chung thanh trên cùng: quay lại, kết quả hiện tại, kỷ lục, tạm dừng. Cảnh 3D trong hình được render bằng Three.js với khối hộp và màu trơn, không cần file model.

![Ba game đợt 1: Gộp Số, Dò Mìn và Tháp Chồng](../../images/image-5c179058aac84c99.png)

### Game chạy 3D, kỷ lục và cài đặt

Màn Kỷ lục xếp ba độ khó cạnh nhau cho từng game.

Màn Cài đặt là nơi đổi ngôn ngữ, xuất, nhập dữ liệu và hướng dẫn cài web ra màn hình chính.

![Game Lướt Làn, màn Kỷ lục và màn Cài đặt có chọn ngôn ngữ](../../images/image-e85b4e192055488a.png)

### Hướng dẫn chơi, menu tạm dừng và bản tiếng Anh

Trang hướng dẫn mở đầu bằng hình minh họa luật chính. Bản tiếng Anh dùng cùng bố cục, chỉ đổi chữ và cách viết số.

![Trang hướng dẫn chơi Dò Mìn, menu tạm dừng và trang chủ tiếng Anh](../../images/image-be148190df692acf.png)

### Trang chủ trên máy tính

Màn hình rộng hiện đủ 8 game, ván đang dở nằm cố định bên trái.

![Trang chủ trên máy tính với 8 game](../../images/image-141e876175be4cc7.png)

### Quy ước thiết kế

| Thành phần | Quy ước |
| --- | --- |
| Biểu tượng độ khó | Ba vạch tăng dần: 1 vạch là Dễ, 2 là Trung bình, 3 là Khó; luôn đi kèm chữ ở nơi cần chọn |
| Màu nền và chữ | Nền `#EDF2F9`, thẻ `#FFFFFF`, chữ `#16203A`, chữ phụ `#4B5876` |
| Màu hành động | Xanh `#3867FF`, chỉ dùng cho nút chính và mục đang chọn |
| Màu game | `#FF6B57`, `#FFC53D`, `#19A974`, `#8FD3FF`, `#B9A7FF`; mỗi game một màu bìa |
| Font | Bricolage Grotesque cho tiêu đề và số, Be Vietnam Pro cho nội dung; tự host để chạy offline |
| Vùng chạm | Tối thiểu 44×44 px. Dò Mìn mức Khó có 12 cột nên cần phóng to và kéo bảng |
| Trợ năng | Dò Mìn và Gộp Số phân biệt bằng số, không chỉ bằng màu; tắt chuyển động khi máy bật giảm hiệu ứng |

## Kiến trúc

![Diagram: Sau lần tải đầu, mọi thứ chạy trong trình duyệt (Kiến trúc tổng thể)](../../images/chart-9e86b9c930af0b8a.png)

+ Cloudflare Workers Static Assets · Chỉ phục vụ file tĩnh: HTML, JS, hình, âm thanh
+ Trình duyệt của người chơi
  + Service worker (highlighted) · cache toàn bộ file
  + Khung ứng dụng (Preact) · trang chủ, chọn độ khó, kết quả, kỷ lục, cài đặt
  + Game host · nạp game bằng import(), tạm dừng, lưu, dọn dẹp
  + Storage service · nơi duy nhất đọc và ghi dữ liệu
  + IndexedDB · kỷ lục, ván dở, cài đặt
  + Game 2D (Phaser 4) · riêng Sudoku dùng DOM
  + Game 3D (Three.js) · va chạm tự viết
+ Cloudflare Workers Static Assets → Service worker: chỉ khi có mạng: lần đầu và khi có bản mới
+ Service worker → Khung ứng dụng (Preact)
+ Khung ứng dụng (Preact) → Game host
+ Storage service ↔ IndexedDB
+ Game host → Storage service
+ Game host → Game 2D (Phaser 4)
+ Game host → Game 3D (Three.js)

Khung ứng dụng không biết luật của từng game. Mỗi game là một module riêng theo cùng một interface, nên thêm game mới không phải sửa khung.

```ts
interface GameModule {
  id: string;                       // 'gop-so'
  version: number;
  help: Record<Locale, HelpContent>; // thiếu một ngôn ngữ là lỗi build
  mount(el: HTMLElement, ctx: GameContext): Promise<GameInstance>;
}

type Locale = 'vi' | 'en';

interface HelpContent {
  goal: string;
  touch: { action: string; result: string }[];
  keyboard: { action: string; result: string }[];
  tip: string;
}

interface GameContext {
  locale: Locale;
  difficulty: Difficulty;
  savedState?: unknown;
  settings: Settings;
  onScore(value: number): void;     // cập nhật thanh điểm
  onSave(state: unknown): void;
  onEnd(result: { value: number; won: boolean }): void;
}

interface GameInstance {
  pause(): void;
  resume(): void;
  destroy(): void;                  // bắt buộc dọn canvas, bộ nhớ, sự kiện
}
```

```text
src/
  app/        trang chủ, chọn độ khó, kết quả, kỷ lục, cài đặt
  core/       game host, storage, âm thanh, đăng ký service worker
  i18n/       vi.ts · en.ts cho phần khung
  games/
    gop-so/   logic.ts · difficulty.ts · scene.ts · vi.ts · en.ts · index.ts
    do-min/
    thap-chong/
  games.ts    danh sách game: tên, loại, hình bìa, hàm import()
```

Tách `logic.ts` khỏi phần vẽ để kiểm thử luật chơi mà không cần canvas.

### Cách hoạt động offline

1. Lần đầu mở web, trang chủ hiện ngay, service worker tải toàn bộ game ở nền.
2. Tải xong, trang chủ đổi trạng thái thành “Sẵn sàng offline”. Không hiện trước thời điểm này.
3. Những lần sau, mọi file lấy từ cache, có mạng hay không đều như nhau.
4. Khi có bản mới, tải ở nền rồi hỏi người chơi trước khi áp dụng.

### Hai ngôn ngữ

Web có tiếng Việt và tiếng Anh, đổi ngay trong Cài đặt mà không cần tải lại trang.

- **Ngôn ngữ ban đầu:** máy dùng tiếng Việt thì hiện tiếng Việt, còn lại hiện tiếng Anh. Lựa chọn của người chơi được lưu lại.
- **Cách làm:** hai file `vi.ts` và `en.ts` cho phần khung, mỗi game thêm một cặp file riêng. TypeScript báo lỗi khi build nếu một bên thiếu chuỗi, nên không cần thư viện i18n.
- **Số và ngày:** dùng `Intl`, ví dụ 5.684 trong tiếng Việt và 5,684 trong tiếng Anh.
- **Offline:** cả hai ngôn ngữ đều nằm trong gói cache.
- **Kỷ lục:** lưu số thô kèm loại chỉ số, không lưu chữ, nên đổi ngôn ngữ không ảnh hưởng.
- **Bố cục:** kiểm tra cả hai bản, vì độ dài chữ khác nhau.

## Lưu dữ liệu trên thiết bị

Mọi dữ liệu nằm trong một database IndexedDB tên `zochoi`, gồm bốn bảng.

| Bảng | Khóa | Nội dung |
| --- | --- | --- |
| `records` | `[gameId, difficulty]` | Kỷ lục, ngày đạt, số ván, số ván thắng |
| `saves` | `gameId` | Ván đang chơi, để bấm “Chơi tiếp” |
| `settings` | `key` | Ngôn ngữ, âm thanh, rung, giao diện sáng/tối, chất lượng 3D |
| `meta` | `key` | Phiên bản dữ liệu, ngày sao lưu gần nhất, game nào đã xem hướng dẫn |

```ts
type Difficulty = 'easy' | 'medium' | 'hard';

interface GameRecord {
  gameId: string;
  difficulty: Difficulty;
  best: number | null;              // điểm, mili giây, số tầng...
  metric: 'score' | 'timeMs' | 'distance' | 'streak';
  better: 'higher' | 'lower';       // Dò Mìn, Sudoku: 'lower'
  achievedAt: number | null;
  plays: number;
  wins: number;
}

interface GameSave {
  gameId: string;
  difficulty: Difficulty;
  version: number;                  // khác phiên bản game thì bỏ ván dở
  state: unknown;
  updatedAt: number;
}
```

### Khi nào dữ liệu có thể mất

- **Safari:** xóa IndexedDB, localStorage và cache của service worker [sau 7 ngày không tương tác](https://webkit.org/tracking-prevention/). Web đã cài ra màn hình chính được miễn quy định này.
- **Máy đầy bộ nhớ:** trình duyệt có thể xóa bớt dữ liệu. Gọi `navigator.storage.persist()` để xin giữ lại; [WebKit tự quyết định có cấp hay không](https://webkit.org/?p=14403).
- **Người chơi tự xóa dữ liệu duyệt web hoặc đổi máy:** chỉ còn cách khôi phục từ file sao lưu.

### Cách giảm rủi ro

1. Sau ván đầu tiên có kỷ lục, gợi ý cài web ra màn hình chính.
2. Gọi `persist()` ngay sau đó, không gọi lúc vừa mở trang.
3. Có nút **Xuất dữ liệu** và **Nhập dữ liệu** bằng file JSON. Khi nhập, giữ kỷ lục tốt hơn giữa hai bên.
4. Lưu ván đang chơi sau mỗi nước đi với game theo lượt, và khi trang bị ẩn (`visibilitychange`) với game thời gian thực.

Kỷ lục nằm trên máy nên người chơi có thể tự sửa. Điều này không sao khi chưa có bảng xếp hạng chung.

## Triển khai trên Cloudflare gói free

Dùng **Workers Static Assets** và không viết Worker script. Khi đó mọi lượt truy cập đều là file tĩnh, loại [miễn phí và không giới hạn](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

| Giới hạn gói free | Mức | Dự án này |
| --- | --- | --- |
| [Số file mỗi phiên bản](https://developers.cloudflare.com/workers/platform/limits/) | 20.000 | Dự kiến dưới 200 |
| [Dung lượng mỗi file](https://developers.cloudflare.com/workers/platform/limits/) | 25 MiB | File lớn nhất là Phaser, khoảng 1,6 MB chưa nén |
| Lượt gọi Worker | 100.000 mỗi ngày | 0, vì không có script |

Cloudflare Pages cũng chạy được. Chọn Workers vì nó [có nhiều tính năng hơn](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/), tiện nếu sau này thêm bảng xếp hạng. Ngoại lệ: nếu tên miền riêng không dùng nameserver của Cloudflare thì phải chọn Pages.

```jsonc
// wrangler.jsonc
{
  "name": "zochoi",
  "compatibility_date": "2026-12-29",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
```

```text
# public/_headers
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/sw.js
  Cache-Control: no-cache
```

Quy trình phát hành: đẩy code lên GitHub, chạy test, `vite build`, rồi `wrangler deploy`. File `sw.js` phải luôn là `no-cache`, nếu không người chơi có thể kẹt ở bản cũ.

## Lộ trình

Làm xong phần offline và lưu dữ liệu trước khi thêm game, vì mọi game đều dựa vào hai phần này.

| Bước | Làm gì | Xong khi |
| --- | --- | --- |
| 1. Khung | Trang chủ, định tuyến, hai ngôn ngữ, IndexedDB, PWA, deploy Cloudflare | Mở được trang chủ khi mất mạng trên iPhone và Android |
| 2. Gộp Số | Game 2D đầu tiên, chốt giao diện chung của module game | Đủ 3 độ khó, có hướng dẫn chơi bằng hai ngôn ngữ, lưu kỷ lục và ván dở |
| 3. Tháp Chồng | Game 3D đầu tiên, chốt cách dọn bộ nhớ Three.js | Vào ra game 20 lần không tăng bộ nhớ |
| 4. Dò Mìn và phát hành | Game thứ ba, xuất/nhập dữ liệu, gợi ý cài đặt | Ra mắt bản đầu với 3 game |
| 5. Đợt 2 | Cờ Caro, Phá Gạch, Lướt Làn | Mỗi game xong thì phát hành riêng |
| 6. Đợt 3 | Sudoku, Bi Mê Cung | Đủ 8 game |

## Rủi ro kỹ thuật

| Rủi ro | Cách xử lý |
| --- | --- |
| Người chơi kẹt ở bản cũ vì service worker | Hiện thông báo “Có bản mới”, chỉ tải lại khi không ở giữa ván |
| Game 3D nóng máy, tụt fps | Giới hạn pixel ratio ở 2, tự giảm chất lượng khi fps dưới 30, dừng vẽ khi tab ẩn |
| Rò rỉ bộ nhớ khi đổi game | Bắt buộc mỗi game có `destroy()`: hủy Phaser, `dispose()` geometry, material, texture và renderer |
| iPhone chặn âm thanh | Chỉ bật âm thanh sau lần chạm đầu tiên |
| Bi Mê Cung cần cảm biến nghiêng | iPhone phải xin quyền; luôn có cách điều khiển thay thế bằng kéo ngón tay |
