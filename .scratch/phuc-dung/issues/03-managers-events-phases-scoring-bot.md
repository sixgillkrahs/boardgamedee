# 03: Manager Cards, 3-Round Events, End-of-Round Phases, 6-Line Scoring & Smart Bot AI

**What to build:** Complete the full 3-round **Phục Dựng** rules engine: implement all 10 **Thẻ Quản Lý** types (unique abilities + universal `+1 Di chuyển & Hành động`), all 6 **Thẻ Sự Kiện** round rules across `2019–2020` / `2021–2022` / `2023–2024`, the three round-end phases (**ArtisanPhase**, **SalaryPhase**, **ReturnPhase**), full 6-line **Điểm Thành Tựu** Scorepad evaluation (including **Token Nâng Cấp** multipliers on columns `A–E` and red *Phóng viên Dự án* cards), `onPhaseTimeout` fallbacks, and **Smart Bot AI** capable of playing full 2–4P Matches to completion.

**Blocked by:** 02: Core Turn Loop — Worker Placement, Rondel Movement, Construction & Collaborated Construct

**Status:** done

- [x] Players can play **Thẻ Quản Lý** cards up to the active **Thẻ Sự Kiện** turn limit (after worker placement), choosing either the role ability (`+2/+1` Reputation, **Khu Vực Phát Triển**, **Đột Phá**, move/recall worker, swap workers, adjust up to 2 **Token Sản Xuất**) or `+1 Di chuyển & Hành động`.
- [x] All 6 **Thẻ Sự Kiện** enforce their movement/manager limits and round effects across Rounds 1–3, and the three round-end phases resolve workshop influence ties (`Nghệ Nhân` awarded only on strict majority; First Player on Workshop `A`), `1` Reputation per **Nghệ Nhân** salary, and worker return/retention.
- [x] Final scoring computes all 6 Scorepad lines accurately (including FAQ #5 counting only returned workers/artisans in column `A` and `3 AP` per pair of `7 AP` tiles in column `D`) and determines the winning Seat(s).
- [x] `onPhaseTimeout` and `autoActBots` reliably advance every turn and interrupt prompt without deadlocks, verified by full 3-round 2P/3P/4P automated simulations and unit tests.
