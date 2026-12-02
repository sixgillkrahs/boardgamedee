# Research: UNO (Classic 108-Card, Modern 112-Card & Official Variants)

Tài liệu tổng hợp luật chơi **UNO** đối chiếu trực tiếp từ các **nguồn sơ cấp chính thức của Mattel** (*Mattel Consumer Relations / Customer Service Instruction Sheets*), đồng thời phân tách rõ giữa **Luật Chuẩn Mattel (Official Classic Rules)** và **Luật Nhà / Biến Thể Tùy Chọn (Optional Lobby House Rules)** nhằm thiết kế cartridge `uno` cho nền tảng **BoardGameDee**.

---

## 1. Nguồn Tham Chiếu Sơ Cấp (Primary Sources)

Mọi thông số lá bài, luật xử lý cạnh biên (edge cases) và bảng tính điểm trong tài liệu này được đối chiếu từ các tài liệu chính thức sau của **Mattel** (và bản số hóa được Mattel cấp phép cho mục Luật Nhà):

1. **Mattel Classic UNO® Card Game (SKU `42003` — Bộ 108 lá & tờ hướng dẫn tiếng Anh / Wild bổ sung):**
   - Trang hỗ trợ sản phẩm chính thức Mattel: https://service.mattel.com/shop/en-us/ms/uno-card-game-42003
   - Trang hỗ trợ dịch vụ (Classic UNO `42003` / `W2085`): https://service.mattel.com/us/productservicedetail.htm?siteid=27&prodid=7875
   - Tài liệu PDF hướng dẫn chính thức (Mattel Instruction Sheets): `42003-Eng.pdf` (Classic 108-card rules) & `42003-Wild.pdf` (Wild Swap Hands / Wild Customizable rules & 40-point scoring) trên cổng https://service.mattel.com
2. **Mattel Modern UNO® Game (SKU `W2085` — Bộ 112 lá gồm Wild Swap Hands & Wild Customizable):**
   - Trang hỗ trợ sản phẩm chính thức Mattel: https://service.mattel.com/shop/en-us/ms/uno-game-w2085
   - Trang tra cứu hướng dẫn: https://service.mattel.com/shop/en-us/lamb/uno%C2%AE-game-p-w2085
3. **Mattel UNO FLIP!™ (SKU `GDR44` — Biến thể 2 mặt Sáng/Tối, tham khảo mở rộng tương lai):**
   - Trang hỗ trợ sản phẩm & hướng dẫn (`GDR44-Eng.pdf`): https://service.mattel.com/us/productservicedetail.htm?siteid=27&prodid=18498
4. **Mattel UNO Show 'em No Mercy™ (SKU `HWV18` — Biến thể chính thức có Stacking, 7–0 & Mercy Rule, tham khảo mở rộng tương lai):**
   - Trang hỗ trợ sản phẩm & hướng dẫn (`HWV18`): https://service.mattel.com/us/productservicedetail.htm?siteid=27&prodid=20815
5. **Bản Số Hóa Chính Thức Được Cấp Phép (Tham khảo chuẩn hóa Luật Nhà — House Rules):**
   - *UNO!™* (Mattel163 Official Mobile/Digital Rules): https://www.letsplayuno.com
   - *UNO* (Ubisoft Official Digital House Rules: Stacking, 7–0, Jump-In, Force Play): https://www.ubisoft.com

---

## 2. Thành phần Bộ bài Chuẩn (Exact Card Composition)

### A. Bộ bài UNO Cổ Điển — 108 Lá (`42003-Eng.pdf`)
Theo tờ hướng dẫn chính thức của Mattel (https://service.mattel.com/shop/en-us/ms/uno-card-game-42003), bộ bài Classic UNO gồm chính xác **108 lá** chia thành **4 màu chuẩn**: **Đỏ (`red`)**, **Vàng (`yellow`)**, **Xanh Lá (`green`)**, **Xanh Dương (`blue`)**, cộng thêm các lá **Đổi Màu (`wild`)**:

| Nhóm Lá Bài | Chi Tiết Số Lượng | Số Lá / Màu | Tổng Số Lá |
| :--- | :--- | :---: | :---: |
| **Lá Số `0`** | 1 lá `0` mỗi màu | 1 | **4** |
| **Lá Số `1–9`** | 2 lá cho mỗi số từ `1` đến `9` mỗi màu | 18 | **72** |
| **Tổng Lá Số (Number Cards)** | `19` lá mỗi màu × 4 màu | **19** | **76** |
| **Skip (Cấm Lượt)** | 2 lá mỗi màu | 2 | **8** |
| **Reverse (Đảo Chiều)** | 2 lá mỗi màu | 2 | **8** |
| **Draw Two (`+2` / Rút 2)** | 2 lá mỗi màu | 2 | **8** |
| **Tổng Lá Hành Động (Action Cards)** | `6` lá mỗi màu × 4 màu | **6** | **24** |
| **Wild (Đổi Màu)** | Không màu (đen), chọn màu tiếp theo | — | **4** |
| **Wild Draw Four (`+4` / Đổi Màu Rút 4)** | Không màu (đen), chọn màu + đối thủ rút 4 | — | **4** |
| **Tổng Lá Wild (Classic)** | — | — | **8** |
| **TỔNG CỘNG CLASSIC DECK** | `76 + 24 + 8` | — | **108 lá** |

### B. Bộ bài UNO Hiện Đại — 112 Lá (`W2085` / `42003-Wild.pdf`)
Từ các ấn bản hiện đại do Mattel phát hành (https://service.mattel.com/shop/en-us/ms/uno-game-w2085), bộ bài được nâng lên **112 lá** bằng cách giữ nguyên 108 lá cổ điển và thêm **4 lá Wild đặc biệt**:

| Lá Bổ Sung (112-Card Modern Deck) | Số Lượng | Chức Năng Chính Thức (Mattel `42003-Wild.pdf`) |
| :--- | :---: | :--- |
| **Wild Swap Hands** *(một số bản in mới đổi thành **Wild Shuffle Hands**)* | **1** | Đổi màu tùy chọn **VÀ** bắt buộc đổi toàn bộ bài trên tay của mình với **1 người chơi bất kỳ** do mình chọn. *(Lưu ý: nếu đánh lá này là lá cuối cùng trên tay để về nhất thì **không** phải đổi bài — ván kết thúc ngay).* |
| **Wild Customizable** *(Lá Trắng Tự Ghi Luật)* | **3** | Đổi màu tùy chọn **VÀ** kích hoạt luật tự chế ghi bằng bút chì trước ván đấu (ví dụ trong sách Mattel: *"Người kế tiếp phải rút đến khi ra đúng màu đã chọn"*). Người chơi có thể chọn bỏ 1–3 lá này ra ngoài nếu muốn chơi thuần Classic. |
| **TỔNG CỘNG MODERN DECK** | **+4** | **112 lá** (`108 + 1 + 3`) |

> **Gợi ý cho BoardGameDee:** Nên hỗ trợ mặc định **Classic 108 lá** và cho phép bật toggle tùy chọn **"Thêm Wild Swap Hands (+1 lá)"** (và tùy chọn các hiệu ứng preset cho Wild Customizable nếu muốn) trong cấu hình phòng.

### C. Card Asset Checklist (Danh Sách Texture/Sprite Để Gắn Ảnh Bài)
Để khi có bộ ảnh lá bài (ảnh lẻ hoặc sprite atlas) ta có thể map 1-1 không thiếu sót vào asset loader của BoardGameDee, đây là tổng số **mặt bài duy nhất (unique face textures)** cần có:

- **Lá bài có màu (`4 màu × 13 mặt = 52 mặt bài duy nhất`):**
  - **4 Màu (`color`):** `red`, `yellow`, `green`, `blue`
  - **13 Giá trị (`value`) cho từng màu:**
    - Số (10 mặt): `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, `9`
    - Hành động (3 mặt): `skip`, `reverse`, `draw2`
  - **Key gợi ý:** `${color}_${value}` (VD: `red_0`, `red_7`, `yellow_skip`, `green_reverse`, `blue_draw2`)
- **Lá bài Wild Classic (`2 mặt bài duy nhất`):**
  - `wild` (Đổi Màu — 4 lá trong bộ)
  - `wild_draw4` (Đổi Màu `+4` — 4 lá trong bộ)
- **Mặt Lưng Bài (`1 texture`):**
  - `card_back` (Mặt úp UNO màu đen/đỏ chuẩn)
- **Tùy chọn Mở Rộng Modern 112-Card (`+2 mặt bài duy nhất`, không bắt buộc cho Classic 108):**
  - `wild_swap_hands` (1 lá)
  - `wild_customizable` (3 lá)

| Phiên Bản Bộ Bài | Mặt Có Màu | Mặt Wild | Mặt Lưng | Tổng Unique Textures |
| :--- | :---: | :---: | :---: | :---: |
| **Classic 108 lá (Tối thiểu cần đủ)** | 52 | 2 | 1 | **55 ảnh/ô sprite** |
| **Modern 112 lá (Đầy đủ)** | 52 | 4 | 1 | **57 ảnh/ô sprite** |

---

## 3. Thiết lập Ván đấu & Số lượng Người chơi (Setup & Player Count)

Theo hướng dẫn chính thức Mattel (`42003-Eng.pdf` / https://service.mattel.com/shop/en-us/ms/uno-card-game-42003):

1. **Số lượng người chơi chính thức:** **2 đến 10 người chơi** (khuyến nghị từ 7 tuổi trở lên).
   - *Đề xuất giao diện bàn chơi BoardGameDee:* Hỗ trợ chính thức **`minSeats: 2`**, **`maxSeats: 10`** (hoặc bố cục bàn tối ưu đẹp nhất ở 2–8 ghế, co giãn động đến 10 ghế khi phòng đông).
2. **Chọn người chia bài (Dealer):** Mỗi người rút 1 lá; người có **số lớn nhất** làm Dealer (các lá Action/Wild tính là `0`). *(Trên BoardGameDee: chọn ngẫu nhiên ghế `dealerSeatNo` ở ván 1, các ván sau xoay vòng theo chiều kim đồng hồ).*
3. **Chia bài khởi đầu:** Xáo kỹ bộ bài và chia **7 lá** cho mỗi người chơi.
4. **Tạo chồng bài Rút & Bỏ:**
   - Đặt các lá còn lại úp xuống giữa bàn làm **Chồng Bài Rút (`DRAW pile`)**.
   - Lật ngửa **1 lá trên cùng** của `DRAW pile` ra làm **Chồng Bài Bỏ (`DISCARD pile`)**.
5. **Chiều chơi & Người đi đầu tiên:** Mặc định người **bên trái Dealer** đi trước theo **chiều kim đồng hồ (`direction = 1`)**, trừ khi lá đầu tiên lật lên là một lá Hành Động/Wild kích hoạt luật cạnh biên bên dưới.

### Bảng Luật Cạnh Biên Khi Lật Lá Đầu Tiên (Official First-Card Flip Rules)
Theo chính xác mục *Setup / Action Cards* trong hướng dẫn Mattel (https://service.mattel.com/us/productservicedetail.htm?siteid=27&prodid=7875):

| Lá Đầu Tiên Lật Lên Discard Pile | Xử Lý Chính Thức Theo Mattel |
| :--- | :--- |
| **Lá Số (`0–9`)** | Không có hiệu ứng đặc biệt. Màu & số hiện tại là của lá đó; người bên trái Dealer đánh trước. |
| **Wild Draw Four (`+4`)** | **KHÔNG được bắt đầu bằng `+4`!** Trả lá này lại vào giữa Draw Pile, **xáo lại bộ bài** và lật 1 lá mới (lặp lại nếu tiếp tục lật ra `+4`). |
| **Wild (Đổi Màu)** | Người chơi đầu tiên (bên trái Dealer) **được chọn màu khởi đầu** rồi tiến hành đánh lượt của mình như bình thường. |
| **Draw Two (`+2`)** | Người chơi đầu tiên (bên trái Dealer) **phải rút ngay 2 lá và mất lượt**; lượt chuyển cho người kế tiếp. |
| **Skip (Cấm Lượt)** | Người chơi đầu tiên (bên trái Dealer) **bị bỏ lượt**; người bên trái của họ (người thứ 2 tính từ Dealer) đi trước. |
| **Reverse (Đảo Chiều)** | **Chiều chơi đảo ngược** (ngược chiều kim đồng hồ — sang bên phải), và **chính Dealer là người đi đầu tiên**! *(Trong bàn 2 người: `Reverse` tương đương `Skip`, người bên trái Dealer bị skip nên **Dealer đi trước** — trùng khớp hoàn toàn!).* |
| **Wild Swap Hands** *(bộ 112 lá)* | Người đi đầu tiên (bên trái Dealer) chọn màu khởi đầu **VÀ** được quyền đổi bài với 1 người chơi bất kỳ. |
| **Wild Customizable** *(bộ 112 lá)* | Người đi đầu tiên chọn màu khởi đầu và áp dụng luật tự chế ghi trên lá bài. |

---

## 4. Cấu trúc Lượt chơi & Luật Đánh Bài Chuẩn (Core Gameplay & Edge Cases)

Tất cả các quy tắc dưới đây tuân theo tài liệu chuẩn Mattel `42003-Eng.pdf` / `W2085` (https://service.mattel.com/us/productservicedetail.htm?siteid=27&prodid=7875):

### A. Quy tắc Khớp Bài (Matching Rule)
- Trong lượt của mình, người chơi phải đánh **1 lá bài duy nhất** (Classic UNO không cho đánh nhiều lá cùng lúc) khớp với lá trên đỉnh `DISCARD pile` theo ít nhất 1 trong 3 tiêu chí:
  1. **Cùng Màu (`color`)** — hoặc khớp với `activeColor` nếu lá đỉnh đang là lá `Wild`.
  2. **Cùng Số (`0–9`)**.
  3. **Cùng Ký Hiệu Hành Động (`Skip`, `Reverse`, `Draw Two`)**.
  - Hoặc đánh một lá **Wild** (trừ giới hạn riêng của `Wild Draw Four`).

### B. Luật Rút Bài & Quyền Chủ Động Rút (Draw 1 & Play-If-Playable)
- Nếu không có lá nào hợp lệ — **hoặc chủ động chọn KHÔNG đánh** dù trên tay có lá hợp lệ (Mattel cho phép người chơi tự nguyện không đánh để giấu bài!) — người chơi phải **rút đúng 1 lá** từ đỉnh `DRAW pile`.
- Nếu lá **vừa rút ra** có thể đánh được ngay, người chơi **được quyền chọn**:
  - **Đánh ngay lá vừa rút** trong cùng lượt đó, HOẶC
  - **Giữ lại trên tay** (`Pass`) và kết thúc lượt.
- **Lưu ý quan trọng:** Sau khi đã rút bài, người chơi **KHÔNG được phép đánh các lá cũ khác có sẵn trên tay**, chỉ được đánh đúng lá vừa rút (nếu hợp lệ).

### C. Luật Đặc Biệt Cho Bàn 2 Người Chơi (Official Two-Player Rules)
Theo mục *Special Rules for Two-Player Games* của Mattel (`42003-Eng.pdf`):
- **`Reverse` hoạt động hệt như `Skip`:** Khi một người đánh `Reverse` trong bàn 2 người, đối thủ bị mất lượt và **người đánh `Reverse` được đi tiếp ngay lập tức**.
- **`Skip`:** Đối thủ mất lượt; người đánh được đi tiếp ngay lập tức.
- **`Draw Two` & `Wild Draw Four`:** Đối thủ phải rút 2 (hoặc 4) lá và mất lượt; **lượt quay ngay lại người vừa đánh**.

### D. Luật Giới Hạn & Bắt Lỗi `Wild Draw Four` (`+4` Restriction & Challenge Rule)
Đây là luật quan trọng nhất của UNO chính thức mà nhiều người chơi ngoài đời hay bỏ qua (Mattel `42003-Eng.pdf`):
1. **Điều kiện đánh hợp pháp:** Bạn **chỉ được phép** đánh `Wild Draw Four` khi trên tay **KHÔNG CÓ BẤT KỲ LÁ NÀO trùng MÀU (`activeColor`)** với lá hiện tại trên `DISCARD pile`.
   - *Lưu ý kỹ:* Có lá trùng **số**, trùng **ký hiệu hành động** khác màu, hoặc có lá **Wild** khác trên tay **VẪN ĐƯỢC PHÉP** đánh `Wild Draw Four` hợp pháp! Chỉ xét duy nhất điều kiện **trùng MÀU**.
2. **Bluff (Đánh láo) & Quyền Bắt Lỗi (Challenge):**
   - Người chơi **có thể cố tình đánh láo** `Wild Draw Four` dù đang cầm lá trùng màu, chấp nhận rủi ro bị bắt lỗi.
   - **Chỉ duy nhất người chơi kế tiếp** (người sắp bị phạt rút 4) mới có quyền chọn **Accept (Chấp nhận rút 4 & mất lượt)** hoặc **Challenge (Bắt lỗi / Khiếu nại)**.
3. **Kết quả Khiếu Nại (Challenge Resolution):**
   - Người đánh `+4` bắt buộc **lật bài trên tay cho riêng người khiếu nại xem** (*show hand to the challenger*).
   - **Trường hợp CÓ TỘI (Guilty — đúng là có lá trùng màu cũ trên tay):**
     - Người đánh `+4` phải **tự rút 4 lá** thay cho nạn nhân.
     - Lá `Wild Draw Four` cùng màu mới đã chọn vẫn giữ nguyên trên `DISCARD pile`, và **người khiếu nại KHÔNG bị mất lượt** (tiếp tục thực hiện lượt bình thường của mình).
   - **Trường hợp VÔ TỘI (Innocent — không có lá nào trùng màu cũ):**
     - Người khiếu nại thua kèo: phải **rút 4 lá gốc + 2 lá phạt = tổng cộng 6 lá** VÀ **bị mất lượt** (lượt chuyển tiếp cho người sau họ).
   - *Cạnh biên về nhất bằng `+4`:* Nếu người chơi đánh `Wild Draw Four` là **lá cuối cùng trên tay**, lúc đánh họ không còn lá nào khác nên chắc chắn **luôn hợp lệ** (không cần mở pha Challenge — người kế tiếp tự động rút 4 lá để tính điểm).

### E. Luật Hô "UNO!" & Bắt Lỗi Quên Hô (Calling "UNO!" & Catch Penalty)
Theo tài liệu Mattel (`42003-Eng.pdf` / https://service.mattel.com/shop/en-us/ms/uno-card-game-42003):
- Khi đánh lá áp chót (số bài trên tay giảm từ **2 lá xuống còn 1 lá**), người chơi phải hô **"UNO!"**.
- **Cửa sổ bắt lỗi chính thức (Official Catch Timing):**
  - Nếu người chơi **quên hô "UNO!"** và bị **bất kỳ người chơi nào khác** trên bàn phát hiện & hô bắt lỗi **TRƯỚC KHI người chơi kế tiếp bắt đầu lượt của họ**, người quên hô bị phạt **rút ngay 2 lá**.
  - **Định nghĩa chính thức của Mattel về *"bắt đầu lượt (begins their turn)"*:** Là khoảnh khắc người kế tiếp **đánh một lá bài từ trên tay** HOẶC **rút một lá bài từ `DRAW pile`**.
  - Nếu không ai bắt lỗi trước thời điểm đó, người quên hô **được an toàn** (không còn bị phạt nữa).
  - *Cài đặt UX trên BoardGameDee:* Cung cấp nút **UNO!** bật sáng khi người chơi còn 2 lá (có thể bấm ngay trước hoặc ngay sau khi đánh lá áp chót) và nút **Bắt Lỗi (Catch!)** hiện lên cho các đối thủ ngay khi người đó xuống 1 lá mà chưa bấm UNO, tự động đóng ngay khi người kế tiếp thực hiện hành động (Play/Draw).

### F. Luật Xáo Lại Chồng Bài Bỏ (Reshuffling Discard Pile)
- Khi `DRAW pile` cạn bài mà ván đấu chưa kết thúc (hoặc không đủ lá cho 1 lệnh rút `+2`/`+4`/`+6`), **giữ lại lá trên cùng của `DISCARD pile`**, gom toàn bộ các lá bên dưới `DISCARD pile`, **xáo đều** rồi lật úp tạo thành `DRAW pile` mới (Mattel `42003-Eng.pdf`).
- *Cạnh biên phòng hộ cho Engine số (Digital Safeguard):* Trong trường hợp cực hiếm toàn bộ bài đang nằm hết trên tay các người chơi (`drawPile.length === 0` và `discardPile.length <= 1`), dừng rút số lá còn thiếu (hoặc kết thúc hòa/tính điểm người ít điểm nhất) để không bao giờ bị treo vòng lặp vô hạn.

### G. Luật Về Nhất Bằng Lá Hành Động (Going Out on an Action Card)
Theo quy định chính thức của Mattel (`42003-Eng.pdf` / `W2085`):
- Nếu lá bài **cuối cùng** người thắng đánh ra để về nhất (còn 0 lá) là **`Draw Two` (`+2`)** hoặc **`Wild Draw Four` (`+4`)**, người chơi kế tiếp **VẪN PHẢI rút đủ 2 hoặc 4 lá** trước khi tính điểm!
- Những lá bài vừa rút thêm đó **ĐƯỢC TÍNH VÀO TỔNG ĐIỂM** cộng cho người thắng ván!
- Với `Skip` hoặc `Reverse` là lá cuối cùng: ván đấu kết thúc ngay lập tức (không ảnh hưởng số lá đối thủ).
- Với `Wild Swap Hands` là lá cuối cùng (bộ 112 lá): người chơi thắng ngay và **không** thực hiện hoán đổi bài.

---

## 5. Cách Tính Điểm & Kết Thúc Trận Đấu (Scoring & Win Modes)

### A. Chế Độ Thắng Trận
1. **Official Mattel Match (Đua 500 Điểm):**
   - Khi 1 người hết sạch bài trên tay, ván (round) kết thúc.
   - Người về nhất được cộng **tổng điểm của tất cả các lá còn sót lại trên tay toàn bộ đối thủ**.
   - Ván mới tiếp tục chia bài lại cho đến khi có người đầu tiên đạt **≥ 500 điểm** để thắng chung cuộc (https://service.mattel.com/shop/en-us/ms/uno-card-game-42003).
2. **Single Round (Chơi Nhanh 1 Ván):**
   - Phù hợp cho chơi nhanh online trên BoardGameDee: ai hết bài trước trong ván đó thắng trận ngay lập tức (vẫn hiển thị bảng điểm tay bài đối thủ để tham khảo).

### B. Bảng Giá Trị Điểm Chính Thức Của Mattel (`42003-Eng.pdf` & `42003-Wild.pdf`)

| Loại Lá Bài | Điểm Cộng Cho Người Thắng | Nguồn Xác Minh |
| :--- | :---: | :--- |
| **Lá Số (`0` – `9`)** | **Đúng bằng giá trị mặt số** (`0` đến `9` điểm) | Mattel `42003-Eng.pdf` |
| **Draw Two (`+2`)** | **20 điểm** | Mattel `42003-Eng.pdf` |
| **Reverse (Đảo Chiều)** | **20 điểm** | Mattel `42003-Eng.pdf` |
| **Skip (Cấm Lượt)** | **20 điểm** | Mattel `42003-Eng.pdf` |
| **Wild Swap Hands** *(bộ 112 lá)* | **40 điểm** | Mattel `42003-Wild.pdf` |
| **Wild Customizable** *(bộ 112 lá)* | **40 điểm** | Mattel `42003-Wild.pdf` |
| **Wild (Đổi Màu)** | **50 điểm** | Mattel `42003-Eng.pdf` |
| **Wild Draw Four (`+4`)** | **50 điểm** | Mattel `42003-Eng.pdf` |

*(Ghi chú biến thể: Một số ấn bản mới sau này có thể in Wild Customizable = 50 điểm, tuy nhiên tờ hướng dẫn gốc `42003-Wild.pdf` của Mattel trên `service.mattel.com` quy định chuẩn là **40 điểm** cho cả `Wild Swap Hands` và `Wild Customizable`.)*

---

## 6. Các Luật Nhà / Biến Thể Phổ Biến Nên Hỗ Trợ Bật/Tắt Trong Sảnh (Optional Lobby House Rules)

Tương tự hệ thống bật/tắt bản mở rộng của **Imploding Kittens** trên BoardGameDee, phòng chơi UNO nên tách bạch rõ **Chế độ Chuẩn Mattel (Official Classic)** làm mặc định (hoặc preset "Chuẩn Quốc Tế") và cho phép chủ phòng bật/tắt các **Luật Nhà Phổ Biến (House Rules)** vốn đã được chuẩn hóa trong các bản UNO số chính thức (*Mattel163 / Ubisoft*) và biến thể Mattel mới (*UNO Show 'Em No Mercy*):

| Luật / Tính Năng | Luật Chuẩn Mattel Classic (`42003`) | Luật Nhà Tùy Chọn Trong Sảnh (Toggle) | Ghi Chú Nguồn & Cách Vận Hành |
| :--- | :--- | :--- | :--- |
| **Chồng Bài Phạt (Stacking `+2` / `+4`)** | **KHÔNG ĐƯỢC PHÉP!** Mattel khẳng định chính thức: bị `+2` hay `+4` phải rút đủ và mất lượt, không thể chồng bài đẩy phạt sang người sau. | 3 mức tùy chọn:<br>• `off` (Chuẩn Mattel — mặc định)<br>• `same_only` (`+2` chồng `+2`; `+4` chồng `+4`)<br>• `progressive` (`+2` chồng `+2`, `+4` chồng lên cả `+2` & `+4`) | Luật cộng dồn (`equal or higher`) được Mattel chính thức hóa trong **UNO Show 'em No Mercy (`HWV18`)** và có trong room settings của *Mattel163 / Ubisoft*. *(Lưu ý: khi bật Stacking trên `+4`, pha Challenge chỉ áp dụng cho `+4` đầu tiên hoặc tắt Challenge khi stacking đang bật để tránh rối luồng).* |
| **Luật 7–0 (Seven-Zero Rule — BẬT MẶC ĐỊNH THEO YÊU CẦU)** | **KHÔNG CÓ** trong Classic UNO (`7` và `0` chỉ là lá số thường). | `sevenZeroRule: boolean` (**Mặc định `true`** — có thể bật/tắt trong sảnh):<br>• Đánh **`0`** bất kỳ màu nào → **Toàn bộ người chơi trên bàn chuyền nguyên bài trên tay** cho người kế tiếp theo **chiều chơi hiện tại (`direction`)**.<br>• Đánh **`7`** bất kỳ màu nào → **Người đánh chọn 1 người chơi bất kỳ** để **hoán đổi toàn bộ bài trên tay** với nhau. *(Bàn 2 người tự động hoán đổi ngay với đối thủ duy nhất).* | Luật chính thức trong **UNO Show 'em No Mercy (`HWV18`)** và house rule phổ biến nhất của *Ubisoft / Mattel163*. Xem chi tiết cạnh biên bên dưới. |
| **Nhảy Cóc (Jump-In)** | **KHÔNG CÓ** trong Classic UNO (chỉ đánh đúng lượt). | `jumpInRule: boolean` (Mặc định `false`):<br>• Khi bất kỳ ai có lá **giống hệt 100%** (cùng màu + cùng số/ký hiệu) với lá vừa đánh xuống, họ có thể **đánh chen ngang ngay lập tức** ngoài lượt (không áp dụng cho Wild).<br>• Lượt chơi tiếp tục tính từ người vừa Jump-In! | Chuẩn hóa trong *Ubisoft UNO* & *Mattel163*. Trên online, nên mở cửa sổ phản ứng ngắn hoặc cho phép bấm Jump-In bất kỳ lúc nào trước khi người đang có lượt hành động. |
| **Kiểu Rút Bài (Draw Rule)** | **Rút Đúng 1 Lá (`draw_one`)**: Nếu không đánh được (hoặc không muốn đánh), rút 1 lá; đánh được thì được quyền đánh ngay hoặc pass. | `drawRule: "draw_one" \| "draw_to_match"`<br>• `draw_to_match`: Phải rút liên tiếp từng lá cho đến khi rút được lá đánh được (giới hạn an toàn nếu hết bộ bài).<br>• `forcePlay`: Nếu bật, rút trúng lá đánh được thì bắt buộc đánh ngay. | `draw_to_match` và `forcePlay` là các house rules kinh điển trong bản digital của *Ubisoft / Mattel163*. |
| **Kiểu Thắng Trận (Win Mode)** | **Đua 500 Điểm (`500`)** qua nhiều ván. | `targetScore: 0 \| 100 \| 200 \| 500`<br>• `0` = **Single Round** (1 ván phân thắng bại, chơi cực nhanh).<br>• `100` / `200` / `500` = Đua điểm tích lũy chuẩn Mattel. | Nên để mặc định `0` (Single Round) hoặc `500` kèm mô tả rõ trong sảnh chờ. |
| **Gói Bộ Bài (Deck Variant)** | **Classic 108 lá** (`42003`) | `includeSwapHands: boolean` (Thêm lá **Wild Swap Hands** từ bộ 112 lá `W2085`). | Dùng chung asset bộ 108 lá + thêm 1 lá `wild_swap_hands` nếu có artwork. |

### Quy Cách Chi Tiết Luật 7–0 (Bật Mặc Định Trên BoardGameDee)
1. **Khi đánh lá `0` (bất kỳ màu nào):**
   - Toàn bộ người chơi đang tham gia **xoay/chuyền nguyên bộ bài trên tay** sang người kế tiếp theo **đúng chiều đánh hiện tại (`direction`)**:
     - Chiều kim đồng hồ (`direction = 1`): Người `A → B → C → A` (mỗi người nhận toàn bộ bài cũ của người đứng trước mình).
     - Ngược chiều kim đồng hồ (`direction = -1`): Người `A → C → B → A`.
   - Hiệu ứng hoạt ảnh trên Canvas: Các chồng bài úp bay vòng tròn cùng lúc theo mũi tên `direction` kèm thông báo *"XOAY BÀI CẢ BÀN! (Lá 0)"*.
2. **Khi đánh lá `7` (bất kỳ màu nào):**
   - Chuyển sang pha `awaiting_swap_target`: Người đánh chọn **1 người chơi bất kỳ khác** (bấm trực tiếp lên ghế đối thủ trên bàn hoặc modal chọn mục tiêu) để **đổi toàn bộ bài trên tay** với người đó.
   - **Tối ưu bàn 2 người:** Nếu bàn chỉ có 2 người chơi thì hệ thống **hoán đổi trực tiếp ngay** với đối thủ duy nhất (không bắt bấm chọn thừa).
   - Hiệu ứng hoạt ảnh trên Canvas: Hai chồng bài bay chéo đổi chỗ giữa 2 ghế kèm thông báo *"ĐỔI BÀI! (Lá 7)"*.
3. **Các trường hợp cạnh biên (Edge Cases) của Luật 7–0:**
   - **Đánh `0` hoặc `7` làm lá cuối cùng (`hand.length === 0`):** Người đánh **thắng ván ngay lập tức**, **KHÔNG** xoay bài cả bàn và **KHÔNG** đổi tay rỗng cho ai.
   - **Lá `0` hoặc `7` là lá lật ngửa đầu tiên lúc Setup:** Chỉ tính như lá số mở bàn bình thường, **không** kích hoạt xoay/đổi bài.
   - **Trạng thái `UNO!` sau khi xoay/đổi bài:** Reset `vulnerableUnoSeatNo = null` và cập nhật lại `unoCalledBySeat`: người vừa bị chuyền/đổi sang bộ bài mới có `> 1` lá sẽ tắt cờ UNO; người nhận bộ bài mới đúng `1` lá từ người khác được tính là an toàn (không bị bắt phạt oan trước khi họ có lượt), chỉ bị bắt phạt nếu chính họ đánh từ `2 → 1` mà quên hô UNO.
   - **Bot AI cho lá `7` & `0`:** Khi Bot đánh `7`, Bot luôn chọn đổi bài với **đối thủ đang cầm ít lá nhất** (và ưu tiên đánh `7` khi Bot đang cầm nhiều bài hơn đối thủ dẫn đầu). Khi Bot đang cầm rất ít lá (`≤ 2`), Bot sẽ tránh đánh `0` hoặc `7` trừ khi đó là lá thắng ván hoặc không còn nước đi nào khác.

### Biến Thể Chính Thức Của Mattel (Tham Khảo Mở Rộng Giai Đoạn Sau)
Nếu sau này muốn làm bản mở rộng (như cách Imploding Kittens mở rộng thêm Streaking/Barking), có 2 biến thể chính thức cực kỳ nổi tiếng của Mattel:
1. **UNO FLIP!™ (`GDR44` — https://service.mattel.com/us/productservicedetail.htm?siteid=27&prodid=18498):**
   - Bộ bài **2 mặt**: **Mặt Sáng (Light Side — viền trắng)** với luật nhẹ nhàng (`Draw One`, `Skip`, `Reverse`, `Flip`) và **Mặt Tối (Dark Side — viền đen)** với các đòn trừng phạt nặng hơn hẳn (`Draw Five +5`, `Skip Everyone`, `Wild Draw Color`).
   - Khi ai đánh lá **FLIP**, **toàn bộ bài trên tay, chồng rút và chồng bỏ đều lật sang mặt đối diện**!
2. **UNO Show 'em No Mercy™ (`HWV18` — https://service.mattel.com/us/productservicedetail.htm?siteid=27&prodid=20815):**
   - Luật **Stacking** chính thức (chồng lá Draw có giá trị **bằng hoặc lớn hơn**: `+2`, `+4`, `+6`, `+10`), **7–0** tích hợp sẵn, **Skip Everyone**, **Discard All (Bỏ hết 1 màu)**, và **Mercy Rule (Luật Nhân Từ — cầm ≥ 25 lá trên tay lập tức bị loại khỏi ván!)**.

---

## 7. Đề Xuất Kiến Trúc Cartridge cho BoardGameDee

Đối chiếu với interface chuẩn `GameCartridge<TConfig, TState, TCommand, TPlayerView>` trong `src/cartridges/types.ts` và mô hình phòng chơi của `imploding-kittens`:

### A. Cấu Hình Sảnh (`UnoConfig`)
```ts
export type UnoColor = "red" | "yellow" | "green" | "blue";
export type UnoCardValue =
  | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9"
  | "skip" | "reverse" | "draw2"
  | "wild" | "wild_draw4"
  | "wild_swap_hands"; // Optional 112-card addition

export type UnoStackingMode = "off" | "same_only" | "progressive";
export type UnoDrawMode = "draw_one" | "draw_to_match";

export interface UnoConfig {
  targetScore: 0 | 100 | 200 | 500; // 0 = Single Round, 500 = Official Mattel
  stackingMode: UnoStackingMode;    // "off" = Official Mattel Classic
  sevenZeroRule: boolean;           // Default true: 0 = rotate all hands in direction, 7 = swap with any player
  jumpInRule: boolean;              // House rule (exact card out-of-turn)
  drawMode: UnoDrawMode;            // "draw_one" = Official Mattel Classic
  forcePlayDrawn: boolean;          // House rule
  includeSwapHands: boolean;        // Modern 112-card Wild Swap Hands (+1)
  wd4ChallengeEnabled: boolean;     // Official Mattel Challenge (+4 vs +6)
  turnTimeoutSec: number;           // e.g. 30s
}
```

### B. Trạng Thái Máy Chủ (`UnoState`)
```ts
export interface UnoCard {
  id: string;              // Unique instance ID, e.g. "red_7_1", "wild_draw4_2"
  color: UnoColor | "wild";
  value: UnoCardValue;
}

export type UnoPhase =
  | "awaiting_opening_color" // First card flipped was Wild / Wild Swap Hands
  | "playing"                // Normal turn: play card or draw
  | "drawn_card_decision"    // Drew 1 playable card: play it or pass
  | "awaiting_wd4_challenge" // Next player decides Accept (+4) or Challenge
  | "awaiting_swap_target"   // Played 7 (7-0 rule) or Wild Swap Hands
  | "round_over"             // Multi-round tally screen before next round
  | "match_over";            // Winner reached targetScore (or won single round)

export interface UnoPendingWd4Challenge {
  actorSeatNo: number;          // Player who played Wild Draw Four
  targetSeatNo: number;         // Next player who may Challenge or Accept
  previousActiveColor: UnoColor;// Color BEFORE the +4 was played (used for guilt check!)
  chosenColor: UnoColor;        // Color declared by actor
  actorHadMatchingColor: boolean;
  actorHandSnapshot: UnoCard[]; // Frozen hand at play time to reveal privately on Challenge
}

export interface UnoState {
  config: UnoConfig;
  seats: SeatDescriptor[];
  roundNo: number;
  dealerSeatNo: number;
  phase: UnoPhase;
  direction: 1 | -1;            // 1 = clockwise, -1 = counter-clockwise
  currentSeatNo: number;
  activeColor: UnoColor;
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  hands: Record<number, UnoCard[]>;
  scores: Record<number, number>;

  // Turn & Edge-Case Sub-States
  drawnPlayableCardId: string | null; // Only this card may be played in "drawn_card_decision"
  pendingDrawCount: number;           // Used when stackingMode !== "off"
  pendingDrawKind: "draw2" | "wild_draw4" | null;
  pendingWd4Challenge: UnoPendingWd4Challenge | null;
  pendingSwapActorSeatNo: number | null;

  // Official UNO! Call Window
  // Active when a seat just went 2 -> 1 card and hasn't called UNO yet.
  // Cleared immediately once the next player plays or draws ("begins their turn").
  vulnerableUnoSeatNo: number | null;
  unoCalledBySeat: Record<number, boolean>;

  // Private temporary reveal when Challenge resolves (only shown to challengerSeatNo!)
  lastChallengeReveal: {
    challengerSeatNo: number;
    actorSeatNo: number;
    wasGuilty: boolean;
    revealedHand: UnoCard[];
  } | null;

  roundWinnerSeatNo: number | null;
  roundPointsAwarded: number;
  matchWinnerSeatNo: number | null;
}
```

### C. Lệnh Người Chơi (`UnoCommand`)
```ts
export type UnoCommand =
  | { type: "choose_opening_color"; color: UnoColor }
  | { type: "play_card"; cardId: string; chosenColor?: UnoColor; callUno?: boolean }
  | { type: "draw_card" }
  | { type: "pass_drawn_card" }
  | { type: "respond_wd4_challenge"; challenge: boolean }
  | { type: "choose_swap_target"; targetSeatNo: number }
  | { type: "call_uno" }                          // Self-declare UNO (2 cards or 1 card before caught)
  | { type: "catch_uno"; targetSeatNo: number }   // Any opponent catches vulnerableUnoSeatNo -> +2 penalty
  | { type: "jump_in"; cardId: string }           // Out-of-turn exact match (when jumpInRule = true)
  | { type: "start_next_round" };                 // Advance from "round_over" -> deal next round
```

### D. Bảo Mật Tầm Nhìn (`projectView` → `UnoPlayerView`)
- **Ẩn bài tay đối thủ:** `projectView({ state, viewerSeatNo })` chỉ gửi mảng `UnoCard[]` đầy đủ cho `seatNo === viewerSeatNo`. Mọi ghế khác chỉ nhận `handCount: number` và trạng thái `saidUno: boolean` (tuyệt đối không rò rỉ `drawPile` hay bài đối thủ qua network payload).
- **Lật bài bí mật khi Bắt Lỗi `+4` (Bluff Reveal):** Khi pha `awaiting_wd4_challenge` kết thúc với `challenge: true`, `lastChallengeReveal.revealedHand` chỉ được gửi tới đúng `viewerSeatNo === lastChallengeReveal.challengerSeatNo` (khớp tuyệt đối luật Mattel *"must show their hand to the challenger"*), còn các người chơi khác chỉ thấy thông báo kết quả *"Bắt lỗi thành công (+4)"* hoặc *"Bắt lỗi thất bại (+6)"*.
- **Ván kết thúc (`round_over` / `match_over`):** Lúc này mới mở công khai bài còn lại của mọi ghế để hiển thị bảng tính điểm minh bạch (số, `+20`, `+40`, `+50`).

### E. Gợi Ý Bot AI (`autoActBots`)
- **Chọn lá đánh ưu tiên:**
  1. Nếu đang bị cộng dồn (`pendingDrawCount > 0`), ưu tiên chồng `+2`/`+4` nếu hợp lệ.
  2. Ưu tiên xả lá điểm cao trước (`Draw Two` / `Skip` / `Reverse` = 20đ, hoặc số lớn `7–9`) đặc biệt khi đối thủ kế tiếp còn `≤ 2` lá (ưu tiên tấn công bằng `+2` / `Skip` / `Reverse` / `+4`).
  3. Giữ lá `Wild` / `Wild Draw Four` làm phương án dự phòng trừ khi gần thắng hoặc cần chặn đối thủ sắp về nhất.
- **Chọn màu cho Wild:** Đếm màu xuất hiện nhiều nhất trong các lá còn lại trên tay Bot.
- **Chiến thuật `Wild Draw Four` & Challenge:**
  - Bot thường đánh `+4` hợp pháp (không có màu trùng); có thể cấu hình tỷ lệ bluff nhẹ (~10–15%) khi đối thủ sắp hết bài.
  - Khi bị đánh `+4`, Bot quyết định `Challenge` dựa trên xác suất dựa theo số lá trên tay đối thủ (đối thủ cầm càng nhiều lá càng dễ là bluff — ví dụ `handCount >= 6` có xác suất challenge ~45%, `handCount <= 2` chỉ ~10%).
- **Hô & Bắt Lỗi "UNO!":** Bot tự bấm `call_uno` với độ tin cậy cao (~90%) để thỉnh thoảng người chơi vẫn có cơ hội bấm `catch_uno` vui vẻ; ngược lại Bot cũng có thể bắt lỗi người chơi quên hô sau độ trễ ngắn.

### F. Chiến Lược Gắn Ảnh Lá Bài (Art Loader & Sprite Atlas Mapping)
Để sẵn sàng tích hợp ngay khi nhận bộ ảnh lá bài UNO từ người dùng:
- Định nghĩa 1 hàm thuần duy nhất `getUnoCardFaceKey(card: Pick<UnoCard, "color" | "value">): UnoCardFaceKey`:
  - Nếu `card.color === "wild"` → trả về `"wild"`, `"wild_draw4"`, hoặc `"wild_swap_hands"`.
  - Nếu `card.color !== "wild"` → trả về `${card.color}_${card.value}` (ví dụ: `"red_0"`, `"blue_skip"`, `"green_reverse"`, `"yellow_draw2"`).
- Lưu asset dưới `public/sprites/uno/` theo 1 trong 2 phương án đều tương thích ngay:
  1. **Ảnh lẻ từng lá** (`/sprites/uno/red_0.webp` ... `/sprites/uno/card_back.webp`), hoặc
  2. **1 Sprite Atlas duy nhất** (`/sprites/uno/uno-atlas.webp` + bảng tọa độ `UNO_SPRITE_RECTS[faceKey]`, giống mô hình của `ark-nova` trong `public/sprites/`).
- Luôn có **Canvas/CSS fallback card renderer** (vẽ hình bầu dục nghiêng đặc trưng của UNO + màu chuẩn + biểu tượng số/action) để game chạy hoàn hảo ngay cả trước khi nạp sprite hoặc nếu thiếu lá mở rộng như `wild_swap_hands`.
