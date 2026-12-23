# Design Spec: Reports Page Enhancements (Groups 2, 3, 4)

**Date:** 2026-12-23
**Status:** Draft awaiting approval
**Scope:** Interactive drill-down, 3-second visual cost insights, purchase price comparison, and PNG/PDF/CSV export on the **รายงาน (Reports)** page.

## Intent & Goals
Upgrade the existing single-scroll Reports page ([ReportsPage.jsx](file:///Users/tor/Documents/GitHub/Meephol/src/features/reports/ReportsPage.jsx)) so orchard owners can:
1. Understand cost changes and spending drivers within 3 seconds (period comparison delta, category Donut %, Top 3 highest-spend products, purchase price trend & cheapest shop).
2. Drill down interactively without leaving the page (tap a month bar to jump to that month; tap a plot to inspect its itemized activities and costs).
3. Share or export reports effortlessly (PNG image card / PDF for LINE sharing, plus UTF-8 BOM CSV for Excel/Google Sheets).

### Non-Goals
- Linking weigh bills / revenue / net profit (Group 1 — deferred to a later release).
- Adding any new third-party charting or export dependencies (reuse existing SVG, `html-to-image`, `jspdf`, and `shareOrDownload`).

## Approaches Considered
- **Approach A (Selected):** Keep the familiar single-scroll Reports layout, add a single header `แชร์ / ส่งออก` button opening a Sheet, make existing plot/month cards interactive, and add one compact "สัดส่วนค่าใช้จ่าย" card (Donut + Top 3 products). Best for older/field users — avoids nested tabs and keeps desktop 2-column grid balanced.
- **Approach B (Rejected):** Split into 2 sub-tabs ("ภาพรวม" | "ซื้อของ & งาน"). Adds a second layer of tabs on top of the date-range segmented control, increasing cognitive load.

## Architecture & Pure Logic (`src/lib/reportUtils.js`)
All report calculations live as pure functions in `src/lib/reportUtils.js` with Vitest coverage in `tests/reportUtils.test.js`:
- `previousPeriodRange({ mode, year, month, from, to })`: computes previous month (`month - 1`, wrapping year), previous year (`year - 1`), or preceding equal-day-count custom range, plus Thai label (`จากเดือนก่อน` / `จากปีก่อน` / `จากช่วงก่อนหน้า`).
- `periodDelta(current, previous)`: returns `{ diff, pct, direction }` (`'up' | 'down' | 'flat' | 'new' | 'none'`).
- `categoryBreakdown(rows, categories)`: aggregates total & percentage per category (including user-defined categories), sorted descending.
- `topProductsByCost(lines, products, { from, to, limit = 3 })`: top 3 products by allocated cost in range.
- `plotDrilldownItems(lines, { plotId, from, to, activities, types, products })`: groups cost lines by activity for the selected plot (or `'__garden'`), sorted newest-first, with itemized product/extraCost entries.
- `annotatePurchaseHistory(buys)`: computes unit price, delta vs the immediately preceding purchase (`diff`, `direction`), and flags the lowest unit price (`isLowest`, only when 2+ purchases exist).
- `buildReportCsv({ gardenName, rangeLabel, rep, drillRows })`: generates UTF-8 BOM (`\uFEFF`) RFC-4180 CSV containing summary + per-plot breakdown + itemized cost rows.

## UI Components & UX Details
1. **Header (`ReportsPage.jsx`):** Page head with `รายงาน` title + `แชร์ / ส่งออก` button.
2. **Hero Card:** Displays total cost, period delta pill (e.g. `▼ ลดลง 12% จากเดือนก่อน` in green, `▲ เพิ่มขึ้น 18% จากเดือนก่อน` in amber/red, hidden when both periods are 0), and total purchases in range.
3. **Category Breakdown & Top 3 Card:** Pure SVG `<Donut />` (high contrast, `tabular-nums`, Crisp Field palette) + percentage rows + Top 3 products by spend.
4. **Interactive Plot Cost Rows:** Each plot row becomes a tappable button (`min-height: 48px`, subtle chevron) opening `PlotCostSheet` with itemized activities/costs for that plot in the selected date range.
5. **Interactive Monthly Bars (`Bars.jsx`):** Clicking any month bar in `ต้นทุนรายเดือน` or `ซื้อของเข้า` switches the page to `mode = 'month'` for that month & year and highlights the active month bar.
6. **Enhanced Purchase Price History:** Inside each product `<details>`, show `▲ +X` / `▼ -X` vs previous purchase and a `ถูกสุด` badge on the lowest-priced purchase (when ≥ 2 purchases exist).
7. **Share / Export Sheet (`ReportExportSheet.jsx`):** Renders a clean 640px light-paper summary card (scaled to fit screen like `BillView`, reusing `html-to-image` & `jspdf`) with garden name, date range, total cost, category %, plot costs, and top products; provides 3 actions: **บันทึก/แชร์รูป (PNG)**, **แชร์/โหลด PDF**, and **ส่งออก CSV (Excel)**.

## Verification Plan
- Unit tests in `tests/reportUtils.test.js` covering all pure functions (month/year wrap, custom delta, zero/edge cases, custom categories, plot drill-down, price delta/lowest badge, CSV BOM & escaping).
- Run `npm test && npm run build` and verify zero regressions across all existing tests and PWA bundle.
