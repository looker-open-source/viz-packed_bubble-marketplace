// © 2019 Google LLC.  All rights reserved.
//
// This software is subject to the Google Cloud Terms of Service, as
// modified by the "General Software Terms" of the Google Cloud Service Specific Terms, available at: https://cloud.google.com/terms/service-terms.

import React from "react";
import ReactDOM from "react-dom";
import { darken, displayData, formatType, handleErrors, lighten } from "../common";

describe("Packed Bubble common helpers", () => {
  beforeEach(() => {
    global.LookerCharts = {
      Utils: {
        openDrillMenu: jest.fn(),
        htmlForCell: jest.fn((cell) => cell.html || ""),
        textForCell: jest.fn((cell) =>
          cell && cell.rendered != null ? String(cell.rendered) : String(cell?.value ?? "")
        ),
      },
    };
  });

  describe("formatType", () => {
    it("returns identity formatter when format is not a string", () => {
      const fmt = formatType(null);
      expect(fmt(42)).toBe(42);
    });

    it("formats currency, commas, decimals, and percentages", () => {
      expect(formatType("$#,##0.00")(1234.5)).toBe("$1,234.50");
      expect(formatType("#,##0")(5000)).toBe("5,000");
      expect(formatType("0.00")(12.345)).toBe("12.35");
      expect(formatType("0.0%")(0.256)).toBe("25.60%");
    });
  });

  describe("handleErrors", () => {
    function makeVis() {
      return { addError: jest.fn(), clearErrors: jest.fn() };
    }
    function makeResp(pivots, dims, measures) {
      return {
        fields: {
          pivots: Array.from({ length: pivots }, (_, i) => ({ name: `p${i}` })),
          dimensions: Array.from({ length: dims }, (_, i) => ({ name: `d${i}` })),
          measure_like: Array.from({ length: measures }, (_, i) => ({ name: `m${i}` })),
        },
      };
    }
    const opts = {
      min_pivots: 0,
      max_pivots: 0,
      min_dimensions: 1,
      max_dimensions: 2,
      min_measures: 2,
      max_measures: 4,
    };

    it("passes and clears errors when all field counts are within limits", () => {
      const vis = makeVis();
      expect(handleErrors(vis, makeResp(0, 1, 2), opts)).toBe(true);
      expect(vis.addError).not.toHaveBeenCalled();
      expect(vis.clearErrors).toHaveBeenCalledWith("pivot-req");
      expect(vis.clearErrors).toHaveBeenCalledWith("dim-req");
      expect(vis.clearErrors).toHaveBeenCalledWith("mes-req");
    });

    it("reports pivot, dimension, and measure constraint violations", () => {
      const v1 = makeVis();
      expect(handleErrors(v1, makeResp(1, 1, 2), opts)).toBe(false);
      expect(v1.addError).toHaveBeenCalledWith(
        expect.objectContaining({ group: "pivot-req", title: "Incompatible Pivot Data" })
      );

      const v2 = makeVis();
      expect(handleErrors(v2, makeResp(0, 0, 2), opts)).toBe(false);
      expect(v2.addError).toHaveBeenCalledWith(
        expect.objectContaining({ group: "dim-req", title: "Incompatible Dimension Data" })
      );

      const v3 = makeVis();
      expect(handleErrors(v3, makeResp(0, 1, 1), opts)).toBe(false);
      expect(v3.addError).toHaveBeenCalledWith(
        expect.objectContaining({ group: "mes-req", title: "Incompatible Measure Data" })
      );
    });
  });

  describe("displayData", () => {
    it("returns null for empty cell and plain formatted value when no links/html", () => {
      expect(displayData({}, "10")).toBeNull();
      expect(displayData({ value: 10 }, "$10")).toBe("$10");
    });

    it("injects drillable-link class for html cells", () => {
      const out = displayData({ value: 1, html: '<a href="/x">Open</a>' }, "1");
      expect(out).toBe('<a className="drillable-link" href="/x">Open</a>');
    });

    it("renders drill link element and triggers openDrillMenu on click", () => {
      const container = document.createElement("div");
      document.body.appendChild(container);
      try {
        const element = displayData(
          {
            value: 99,
            links: [{ label: "Inspect", url: "/explore/1", type: "measure_default" }],
          },
          "99"
        );
        ReactDOM.render(element, container);
        const anchor = container.querySelector("a.drillable-link");
        expect(anchor).not.toBeNull();
        expect(anchor.textContent).toBe("99");

        anchor.click();
        expect(global.LookerCharts.Utils.openDrillMenu).toHaveBeenCalledWith(
          expect.objectContaining({
            links: [{ label: "Inspect", url: "/explore/1", type: "measure_default" }],
          })
        );
      } finally {
        ReactDOM.unmountComponentAtNode(container);
        container.remove();
      }
    });
  });

  describe("lighten and darken", () => {
    it("adjusts hex colors and clamps at #000000 and #ffffff", () => {
      expect(lighten("#000000", 100)).toBe("#ffffff");
      expect(lighten("808080", 0)).toBe("#808080");
      expect(darken("#ffffff", 100)).toBe("#000000");
      expect(darken("808080", 0)).toBe("#808080");
      expect(lighten("#102030", 10)).toBe("#293949");
      expect(darken("#a0b0c0", 10)).toBe("#8797a7");
    });
  });
});
