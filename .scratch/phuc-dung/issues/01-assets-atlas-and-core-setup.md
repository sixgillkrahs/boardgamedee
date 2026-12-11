# 01: Official Artwork Packaging, Data Atlas & Cartridge Setup

**What to build:** Package all official **Phục Dựng** board, tile, card, and token artwork into optimized WebP sprites and catalog cover, construct the complete static data atlas for all five **Xưởng Gốm**, 24 **Thẻ Công Trình**, 30 **Thẻ Quản Lý**, 6 **Thẻ Sự Kiện**, **Khu Vực Phát Triển**, **Thanh Danh Tiếng**, and **Ban Điều Hành**, and register the `phuc-dung` **Game Cartridge** with validated 2–4 Seat configuration, Standard/Variable setup initialization, hidden-hand `projectView` redaction, and shared **Channel** permissions.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] All official boards, player mat, tokens, 6 **Thẻ Sự Kiện**, 24 two-sided **Thẻ Công Trình**, 30 **Thẻ Quản Lý**, and catalog cover are converted to optimized WebP assets and registered in the asset preloader.
- [x] Static data atlas encodes every workshop space/gate dot weight, all 24 **Thẻ Công Trình** (`106` slots: `24` Đỏ, `24` Lam, `24` Lục, `24` Trắng, `10` **Gốm Cổ**; `214` AP total), all 30 **Thẻ Quản Lý** (10 roles × 3), all 6 **Thẻ Sự Kiện**, and Administration/Executive tracks.
- [x] `phucDungCartridge` is registered in the cartridge catalog (`2–4` Seats, Standard & Variable Setup config validation), initializes Match state accurately, redacts opponent **Thẻ Quản Lý** hands and deck order in `projectView`, and grants read/write **Channel** access to seated Actors.
- [x] Automated tests verify all data atlas invariants, packaged asset presence on disk, 2–4P setup states, and `projectView` / `resolveChannels` behavior, and TypeScript compilation succeeds cleanly.
