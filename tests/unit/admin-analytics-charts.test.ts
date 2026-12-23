import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  BarChart,
  KpiCard,
  ORDER_STATUS_SEGMENTS,
  StatusBreakdown,
  compactCount,
  monthLabel,
} from "../../src/components/ui/analytics-charts";

test("count charts render a numeric axis without a currency symbol", () => {
  const html = renderToString(
    createElement(BarChart, {
      rows: [
        { label: "Nov", value: 3, valueLabel: "3 orders" },
        { label: "Dec", value: 1200, valueLabel: "1200 orders" },
      ],
      ariaLabel: "Orders created per month",
      formatAxis: compactCount,
    }),
  );

  assert.ok(html.includes("Nov: 3 orders"), "bars expose their values to screen readers");
  assert.ok(html.includes(">1.2k<"), "large counts are abbreviated");
  assert.ok(!html.includes("৳"), "counts are never formatted as money");
});

test("revenue charts label the axis with taka", () => {
  const html = renderToString(
    createElement(BarChart, {
      rows: [{ label: "Vegetable", value: 60000, valueLabel: "৳60,000" }],
      ariaLabel: "Revenue by crop category",
    }),
  );

  assert.ok(html.includes("৳60k"), "axis abbreviates the taka amount");
  assert.ok(html.includes("৳60,000"), "the bar keeps its full accessible label");
});

test("status breakdown lists every status with its count, including zeroes", () => {
  const html = renderToString(
    createElement(StatusBreakdown, {
      segments: ORDER_STATUS_SEGMENTS,
      counts: { pending: 3, confirmed: 0, dispatched: 0, delivered: 0, failed: 0, cancelled: 0 },
      ariaLabel: "Orders by status",
    }),
  );

  for (const segment of ORDER_STATUS_SEGMENTS) {
    assert.ok(html.includes(segment.label), `${segment.label} is listed`);
  }
  assert.ok(html.includes(">3<"), "the pending count is rendered");
  assert.ok(html.includes("aria-label=\"Orders by status."), "the chart is labelled for screen readers");
});

test("kpi cards keep the accent treatment for the revenue tile", () => {
  const accent = renderToString(createElement(KpiCard, { label: "Total revenue", value: "৳0", icon: "payments", accent: true }));
  const plain = renderToString(createElement(KpiCard, { label: "Total users", value: "9", icon: "group" }));

  assert.ok(accent.includes("border-primary"), "accent card uses the brand surface");
  assert.ok(plain.includes("border-outline-variant"), "standard card stays on the neutral surface");
});

test("month labels are rendered as short month names", () => {
  assert.equal(monthLabel("2026-12"), "Dec");
  assert.equal(monthLabel("not-a-month"), "not-a-month");
});
