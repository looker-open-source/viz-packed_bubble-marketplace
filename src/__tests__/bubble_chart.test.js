// © 2019 Google LLC.  All rights reserved.
//
// This software is subject to the Google Cloud Terms of Service, as
// modified by the "General Software Terms" of the Google Cloud Service Specific Terms, available at: https://cloud.google.com/terms/service-terms.

import ReactDOM from "react-dom";

const mockAdd = jest.fn();
global.looker = {
  plugins: {
    visualizations: {
      add: mockAdd,
    },
  },
};
global.LookerCharts = {
  Utils: {
    textForCell: jest.fn((cell) =>
      cell && cell.rendered != null ? String(cell.rendered) : String(cell?.value ?? "")
    ),
    htmlForCell: jest.fn((cell) => cell?.html || ""),
    openDrillMenu: jest.fn(),
  },
};

require("../bubble_chart/bubble_chart_container");

function buildQueryResponse({
  dimensions = [{ name: "category", label: "Category" }],
  measures = [
    { name: "sales", label: "Total Sales" },
    { name: "profit", label: "Total Profit" },
  ],
  tableCalculations = [],
} = {}) {
  return {
    fields: {
      dimensions,
      measures,
      table_calculations: tableCalculations,
    },
  };
}

function buildRows() {
  return [
    {
      category: { value: "Alpha", rendered: "Alpha" },
      sales: { value: 100, rendered: "$100" },
      profit: { value: 50, rendered: "$50" },
    },
    {
      category: { value: "Beta", rendered: "Beta" },
      sales: { value: 400, rendered: "$400" },
      profit: { value: 100, rendered: "$100" },
    },
    {
      category: { value: "Gamma", rendered: "Gamma" },
      sales: { value: 200, rendered: "$200" },
      profit: { value: 10, rendered: "$10" },
    },
  ];
}

function defaultConfig(overrides = {}) {
  return {
    color_by_type: "gradient",
    toColor: ["#7FCDAE", "#ffed6f", "#EE7772"],
    value_labels: true,
    value_titles: true,
    font_size_value: "8",
    font_size_label: "10",
    ...overrides,
  };
}

describe("Packed Bubble visualization", () => {
  let vis;
  let element;
  let done;
  let originalInnerWidthDescriptor;
  let originalInnerHeightDescriptor;
  let didPatchWindowDimensions = false;

  beforeEach(() => {
    expect(mockAdd).toHaveBeenCalledTimes(1);
    vis = Object.assign({}, mockAdd.mock.calls[0][0], {
      addError: jest.fn(),
      clearErrors: jest.fn(),
      trigger: jest.fn(),
    });

    didPatchWindowDimensions = false;
    originalInnerWidthDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "innerWidth"
    );
    originalInnerHeightDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "innerHeight"
    );
    Object.defineProperty(window, "innerWidth", { value: 800, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 600, configurable: true });
    didPatchWindowDimensions = true;

    document.body.innerHTML = '<div id="vis-root"></div>';
    element = document.getElementById("vis-root");
    done = jest.fn();
    vis.create(element, {});
  });

  afterEach(() => {
    if (element) {
      ReactDOM.unmountComponentAtNode(element);
    }
    document.body.innerHTML = "";
    if (didPatchWindowDimensions) {
      if (originalInnerWidthDescriptor) {
        Object.defineProperty(window, "innerWidth", originalInnerWidthDescriptor);
      } else {
        delete window.innerWidth;
      }
      if (originalInnerHeightDescriptor) {
        Object.defineProperty(window, "innerHeight", originalInnerHeightDescriptor);
      } else {
        delete window.innerHeight;
      }
      originalInnerWidthDescriptor = undefined;
      originalInnerHeightDescriptor = undefined;
      didPatchWindowDimensions = false;
    }
  });

  it("registers id, label, and expected Series/Style options", () => {
    expect(vis.id).toBe("bubble_chart");
    expect(vis.label).toBe("Bubble Chart");
    expect(vis.options.color_by_type.default).toBe("gradient");
    expect(vis.options.toColor.default).toEqual(["#7FCDAE", "#ffed6f", "#EE7772"]);
    expect(vis.options.value_labels.default).toBe(true);
    expect(vis.options.value_titles.default).toBe(true);
    expect(vis.options.font_size_value.default).toBe("8");
    expect(vis.options.font_size_label.default).toBe("10");
  });

  it("enforces No Results, minimum measures (>=2), and minimum dimensions (>=1) and always calls done()", () => {
    // 0 rows
    vis.updateAsync([], element, defaultConfig(), buildQueryResponse(), undefined, done);
    expect(vis.addError).toHaveBeenLastCalledWith({ title: "No Results" });
    expect(done).toHaveBeenCalledTimes(1);

    // 1 measure (< 2)
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig(),
      buildQueryResponse({ measures: [{ name: "sales", label: "Total Sales" }] }),
      undefined,
      done
    );
    expect(vis.addError).toHaveBeenLastCalledWith({
      title: "Too few measures",
      message: "This chart requires at least 2 measures selected.",
    });
    expect(done).toHaveBeenCalledTimes(2);

    // 0 dimensions (< 1)
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig(),
      buildQueryResponse({ dimensions: [] }),
      undefined,
      done
    );
    expect(vis.addError).toHaveBeenLastCalledWith({
      title: "Dimensions",
      message: "This chart requires at least 1 dimension.",
    });
    expect(done).toHaveBeenCalledTimes(3);
  });

  it("renders proportional bubbles, stacked labels/values, and registers dynamic size_by/color_by options", () => {
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig(),
      buildQueryResponse(),
      undefined,
      done
    );

    expect(done).toHaveBeenCalledTimes(1);
    expect(vis.addError).not.toHaveBeenCalled();
    expect(vis.trigger).toHaveBeenCalledWith(
      "registerOptions",
      expect.objectContaining({
        size_by: expect.objectContaining({ default: "sales" }),
        color_by: expect.objectContaining({ default: "profit" }),
      })
    );

    const circles = element.querySelectorAll("circle.circle_node");
    expect(circles).toHaveLength(3);
    const radii = Array.from(circles).map((c) => Number(c.getAttribute("r")));
    radii.forEach((r) => expect(r).toBeGreaterThan(0));
    // Sorted descending by size measure (Beta 400 > Gamma 200 > Alpha 100)
    expect(radii[0]).toBeGreaterThan(radii[1]);
    expect(radii[1]).toBeGreaterThan(radii[2]);

    const firstNodeTexts = element.querySelectorAll("g.node")[0].querySelectorAll("text.label");
    expect(firstNodeTexts).toHaveLength(2);
    expect(firstNodeTexts[0].getAttribute("dy")).toBe(".1em");
    expect(firstNodeTexts[1].getAttribute("dy")).toBe("1.5em");
    expect(firstNodeTexts[0].textContent).toBe("Beta");
    expect(firstNodeTexts[1].textContent).toBe("$400");
  });

  it("joins multiple dimensions with '-' and supports dimension and measure table calculations", () => {
    const queryResponse = buildQueryResponse({
      dimensions: [{ name: "region", label: "Region" }],
      measures: [{ name: "sales", label: "Sales" }],
      tableCalculations: [
        { name: "dim_tc", label: "Dim TC", measure: false },
        { name: "meas_tc", label: "Double Sales", measure: true },
      ],
    });
    const rows = [
      {
        region: { value: "US", rendered: "US" },
        dim_tc: { value: "West", rendered: "West" },
        sales: { value: 250, rendered: "250" },
        meas_tc: { value: 500, rendered: "500" },
      },
    ];

    vis.updateAsync(
      rows,
      element,
      defaultConfig({ size_by: "meas_tc", color_by: "sales" }),
      queryResponse,
      undefined,
      done
    );

    expect(vis.addError).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
    const texts = element.querySelectorAll("g.node text.label");
    expect(texts[0].textContent).toBe("US-West");
    expect(texts[1].textContent).toBe("500");
  });

  it("supports Gradient, Fill, and Categorical color rules, custom toColor, and unregistered config fallback", () => {
    // Gradient: opacity clamped >= 0.15 (Gamma has profit 10 / max 100 = 0.10 -> 0.15)
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig({ color_by_type: "gradient", toColor: ["#FF5733"] }),
      buildQueryResponse(),
      undefined,
      done
    );
    let circles = Array.from(element.querySelectorAll("circle.circle_node"));
    expect(circles[0].style.fill).toBe("#FF5733");
    expect(Number(circles[0].style.opacity)).toBeCloseTo(1, 5); // Beta: 100/100
    expect(Number(circles[1].style.opacity)).toBeCloseTo(0.15, 5); // Gamma: 10/100 clamped to 0.15
    expect(Number(circles[2].style.opacity)).toBeCloseTo(0.5, 5); // Alpha: 50/100

    // Fill: solid opacity 1 with toColor[0]
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig({ color_by_type: "fill", toColor: ["#112233"] }),
      buildQueryResponse(),
      undefined,
      done
    );
    circles = Array.from(element.querySelectorAll("circle.circle_node"));
    circles.forEach((c) => {
      expect(c.style.fill).toBe("#112233");
      expect(c.style.opacity).toBe("1");
    });

    // Categorical: buckets across multi-color toColor array with opacity 1
    // Sorted order: Beta (profit 100 -> bucket 2 #0000ff), Gamma (profit 10 -> -1 clamped to bucket 0 #ff0000), Alpha (profit 50 -> bucket 1 #00ff00)
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig({
        color_by_type: "cat",
        toColor: ["#ff0000", "#00ff00", "#0000ff"],
      }),
      buildQueryResponse(),
      undefined,
      done
    );
    circles = Array.from(element.querySelectorAll("circle.circle_node"));
    expect(circles.map((c) => c.style.fill)).toEqual([
      "#0000ff",
      "#ff0000",
      "#00ff00",
    ]);
    circles.forEach((c) => expect(c.style.opacity).toBe("1"));

    // Unregistered config fallback (toColor undefined) renders using the default palette
    vis.updateAsync(buildRows(), element, {}, buildQueryResponse(), undefined, done);
    circles = Array.from(element.querySelectorAll("circle.circle_node"));
    expect(circles).toHaveLength(3);
    circles.forEach((c) => expect(c.style.fill.toLowerCase()).toBe("#7fcdae"));

    // Categorical fallback when toColor is omitted maps across all 3 default palette colors
    vis.updateAsync(
      buildRows(),
      element,
      { color_by_type: "cat" },
      buildQueryResponse(),
      undefined,
      done
    );
    circles = Array.from(element.querySelectorAll("circle.circle_node"));
    expect(circles.map((c) => c.style.fill.toLowerCase())).toEqual([
      "#ee7772",
      "#7fcdae",
      "#ffed6f",
    ]);
  });

  it("handles Display Labels (value_titles), Display Values (value_labels), independent font sizes, and SSF value_format", () => {
    // Titles OFF, Values ON -> centered dy=".3em", uses font_size_label, SSF overrides "$400" to "$400.00"
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig({
        value_titles: false,
        value_labels: true,
        value_format: "$#,##0.00",
        font_size_value: "11px",
        font_size_label: "16px",
      }),
      buildQueryResponse(),
      undefined,
      done
    );
    let nodeTexts = element.querySelectorAll("g.node")[0].querySelectorAll("text.label");
    expect(nodeTexts).toHaveLength(1);
    expect(nodeTexts[0].getAttribute("dy")).toBe(".3em");
    expect(nodeTexts[0].textContent).toBe("$400.00");
    expect(nodeTexts[0].style.fontSize).toBe("16px");

    // Titles ON, Values OFF -> centered dy=".3em", uses font_size_value
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig({
        value_titles: true,
        value_labels: false,
        font_size_value: "12px",
        font_size_label: "20px",
      }),
      buildQueryResponse(),
      undefined,
      done
    );
    nodeTexts = element.querySelectorAll("g.node")[0].querySelectorAll("text.label");
    expect(nodeTexts).toHaveLength(1);
    expect(nodeTexts[0].getAttribute("dy")).toBe(".3em");
    expect(nodeTexts[0].textContent).toBe("Beta");
    expect(nodeTexts[0].style.fontSize).toBe("12px");

    // Both OFF -> 0 text elements
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig({ value_titles: false, value_labels: false }),
      buildQueryResponse(),
      undefined,
      done
    );
    expect(element.querySelectorAll("text.label")).toHaveLength(0);
  });

  it("handles hover border highlight, sanitized #tooltip rendering, mouseout cleanup, and window resize", () => {
    const rows = [
      {
        category: { value: "North", rendered: "North" },
        sales: {
          value: 300,
          rendered: "$300",
          html: '<b>$300</b><meta name="note">',
        },
        profit: {
          value: 75,
          rendered: "$75",
          html: '<i>$75</i><meta name="note2">',
        },
      },
    ];

    vis.updateAsync(rows, element, defaultConfig(), buildQueryResponse(), undefined, done);

    const circle = element.querySelector("circle.circle_node");
    const svgBefore = element.querySelector("svg.bubble");
    expect(Number(svgBefore.getAttribute("width"))).toBeCloseTo(600 * 0.97, 5);
    expect(Number(svgBefore.getAttribute("height"))).toBeCloseTo(600 * 0.97, 5);

    // Hover circle -> border highlight + #tooltip populated and sanitized for both measures
    circle.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 100 }));
    expect(circle.style.strokeWidth).toBe("10");

    const tooltip = document.getElementById("tooltip");
    expect(tooltip).not.toBeNull();
    expect(tooltip.textContent).toContain("North");
    expect(tooltip.textContent).toContain("$300");
    expect(tooltip.textContent).toContain("$75");
    expect(tooltip.querySelector("b")).not.toBeNull();
    expect(tooltip.querySelector("i")).not.toBeNull();
    expect(tooltip.querySelectorAll("meta")).toHaveLength(0);

    // Mouseout bubbles from circle to parent g.node -> removes #tooltip and resets stroke-width
    circle.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
    expect(document.getElementById("tooltip")).toBeNull();
    expect(circle.style.strokeWidth).toBe("0");

    // Window resize updates SVG diameter without duplicating <svg>
    Object.defineProperty(window, "innerHeight", { value: 400, configurable: true });
    window.dispatchEvent(new Event("resize"));
    const svgsAfter = element.querySelectorAll("svg.bubble");
    expect(svgsAfter).toHaveLength(1);
    expect(Number(svgsAfter[0].getAttribute("width"))).toBeCloseTo(400 * 0.97, 5);
    expect(Number(svgsAfter[0].getAttribute("height"))).toBeCloseTo(400 * 0.97, 5);
  });

  it("catches unexpected errors in updateAsync, calls addError, and still invokes done()", () => {
    vis.updateAsync(
      buildRows(),
      element,
      defaultConfig(),
      { fields: null }, // triggers TypeError inside try block
      undefined,
      done
    );
    expect(vis.addError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Rendering Error" })
    );
    expect(done).toHaveBeenCalledTimes(1);
  });
});
