# 02: Core Turn Loop — Worker Placement, Rondel Movement, Construction & Collaborated Construct

**What to build:** Implement the playable main turn loop for **Phục Dựng**: placing workers (or controlled **Nghệ Nhân**) onto any of the six **Xưởng Gốm** intersection gates (max 5 workers, pushing gate-front workers into **Hợp Tác Thi Công**) or onto a Seat's **Ban Điều Hành**, advancing **Token Sản Xuất** step-by-step around adjacent **Xưởng Gốm** rondels, resolving ceramic slots and **Đột Phá** (`Gốm Cổ` included) across the four open **Thẻ Công Trình**, climbing **Khu Vực Phát Triển** branches to unlock the 4th and 5th workers and summit AP, resolving **Hợp Tác Thi Công** owner choices, and completing **Thẻ Công Trình** tiles with **Token Nâng Cấp** assignment and opponent Reputation-recall prompts.

**Blocked by:** 01: Official Artwork Packaging, Data Atlas & Cartridge Setup

**Status:** done

- [x] Workers/Artisans can be placed on valid **Xưởng Gốm** gates (`< 5` workers) or **Ban Điều Hành**, automatically shifting existing gate-front workers into **Hợp Tác Thi Công** and queuing owner collaboration choices (1 rondel step or `+1` Reputation, excluding **Nghệ Nhân**).
- [x] Players execute **Token Sản Xuất** steps sequentially one-by-one according to the active **Thẻ Sự Kiện** movement allowance (`X2`/`X3`), resolving each space's ceramic, **Đột Phá**, **Thẻ Quản Lý** draw, or **Khu Vực Phát Triển** action before the next step.
- [x] Players can start or advance **Thẻ Công Trình** tiles (including running multiple tiles concurrently and placing 2 workers on the same tile), trigger slot bonuses immediately, claim AP + **Token Nâng Cấp** on completion, and prompt opponents to spend `1` Reputation to recall remaining workers (while forbidding the completing Seat from recalling its own completing worker).
- [x] **Khu Vực Phát Triển** handles left/right branch selection, unlocks locked workers at rows 3 and 7, awards summit AP (`7/4/2/1`), and converts surplus moves at the summit into `+1` Reputation.
- [x] TDD tests cover gate crowding, sequential rondel actions, **Đột Phá** on **Gốm Cổ**, FAQ #2/#3 construction edge cases, **Khu Vực Phát Triển** unlocks, and invalid move rejection.
