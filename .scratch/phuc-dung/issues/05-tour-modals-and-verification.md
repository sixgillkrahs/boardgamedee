# 05: Guided Tour, Rules & Config Modals, Responsive Audit & Final Code Review

**What to build:** Implement the interactive spotlight **Guided Tour** (`🎓 Hướng dẫn`), complete **Rules** and **Config** modals for **Phục Dựng**, verify layout/touch/legibility across **Desktop**, **Mobile Portrait**, and **Mobile Landscape**, run the full test suite and production build, and complete the two-axis code review (Standards + Spec).

**Blocked by:** 04: Interactive Canvas Scene & Responsive Room HUD

**Status:** done

- [x] `PhucDungTour` walks players through the **Xưởng Gốm** rondels, **Hợp Tác Thi Công**, **Thẻ Công Trình**, **Thẻ Quản Lý**, **Khu Vực Phát Triển**, **Thanh Danh Tiếng**, and **Thành Tựu** with live viewport-clamped tooltips across Desktop, Mobile Portrait, and Mobile Landscape.
- [x] `PhucDungRulesContent` and `PhucDungConfigContent` provide complete Vietnamese rules reference (including FAQ highlights and 6-line Scorepad guide) and Standard/Variable setup configuration inside `max-h-[90dvh] overflow-y-auto` modals.
- [x] Full Vitest test suite, TypeScript typecheck, and Next.js production build pass cleanly after final edits.
- [x] Two-axis code review (Standards + Spec) confirms full alignment with `spec.md`, `GLOSSARY.md`, ADRs, and `mobile-responsive.md`.
