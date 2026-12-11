# 04: Interactive Canvas Scene & Responsive Room HUD

**What to build:** Build the `PhucDungCanvas` 2D interactive board renderer and `PhucDungRoom` HUD overlay wired into the room router, displaying the official **Xưởng Gốm** cluster (including 90° rotated auxiliary boards in Variable Setup), Administration tracks, open **Thẻ Công Trình** gallery (flipping to restored Điện Kiến Trung art upon completion), **Ban Điều Hành**, hidden **Thẻ Quản Lý** hand, 5 Achievement columns (`A–E`), and 6-line Scorepad summary across **Desktop**, **Mobile Portrait**, and **Mobile Landscape** (`h <= 500px`).

**Blocked by:** 01: Official Artwork Packaging, Data Atlas & Cartridge Setup, 03: Manager Cards, 3-Round Events, End-of-Round Phases, 6-Line Scoring & Smart Bot AI

**Status:** done

- [x] `PhucDungCanvas` measures container dimensions via `ResizeObserver` (capped DPR `<= 2`), adapts geometry across Desktop, Mobile Portrait, and Mobile Landscape (`h <= 500px`), and renders all official sprites with accurate scaled touch/click hitboxes (`>= 40px` targets where applicable).
- [x] Players can inspect and interact directly on Canvas and HUD for every game action: placing workers on **Xưởng Gốm** gates or **Ban Điều Hành**, stepping **Token Sản Xuất**, advancing **Thẻ Công Trình**, picking **Khu Vực Phát Triển** branches, playing **Thẻ Quản Lý** cards, and resolving Collaboration/Recall/Salary/Return prompts.
- [x] End-of-match overlay presents the complete 6-line **Điểm Thành Tựu** Scorepad breakdown per Seat alongside restored Điện Kiến Trung artwork.
- [x] Room compiles cleanly with zero TypeScript errors and preserves all existing platform navigation and chat drawer behavior.
