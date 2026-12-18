// Property and fuzz tests for compaction, bounds correction, responsive
// layouts and the grid/pixel maths. fast-check generates the inputs and
// shrinks any failure to the smallest one that still breaks.

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { calcGridItemPosition, calcWHRaw, calcXY } from "../calculate-utils";
import {
  horizontalCompactor,
  noCompactor,
  verticalCompactor,
} from "../compactors";
import { fastHorizontalCompactor, fastVerticalCompactor } from "../extras";
import { createLayoutEngine } from "../layout-engine";
import { findOrGenerateResponsiveLayout } from "../responsive-utils";
import type { Compactor, Layout, LayoutItem } from "../types";
import { cloneLayout, collides } from "../utils";

const geometry = (layout: Layout) =>
  layout
    .map(({ h, id, w, x, y }) => ({ h, id, w, x, y }))
    .sort((a, b) => a.id.localeCompare(b.id));

const overlapping = (layout: Layout) => {
  const pairs: string[] = [];
  for (let a = 0; a < layout.length; a++) {
    for (let b = a + 1; b < layout.length; b++) {
      if (collides(layout[a], layout[b])) {
        pairs.push(`${layout[a].id}/${layout[b].id}`);
      }
    }
  }
  return pairs;
};

const outOfBounds = (layout: Layout, cols: number) =>
  layout
    .filter(
      (item) =>
        !(
          item.x >= 0 &&
          item.y >= 0 &&
          item.w >= 1 &&
          item.h >= 1 &&
          item.x + item.w <= cols
        )
    )
    .map((item) => item.id);

const staticsDoNotOverlap = (layout: Layout) =>
  overlapping(layout.filter((item) => item.static)).length === 0;

// In-bounds layouts that may overlap, with some static items.
const layoutArb = (cols: number) =>
  fc
    .array(
      fc.record({
        h: fc.integer({ max: 3, min: 1 }),
        isStatic: fc.boolean(),
        w: fc.integer({ max: cols, min: 1 }),
        x: fc.integer({ max: cols - 1, min: 0 }),
        y: fc.integer({ max: 8, min: 0 }),
      }),
      { maxLength: 8 }
    )
    .map((items) =>
      items.map(({ h, isStatic, w, x, y }, index) => ({
        h,
        id: `i${index}`,
        w: Math.min(w, cols - x),
        x,
        y,
        ...(isStatic ? { static: true } : {}),
      }))
    );

const colsAndLayout = fc
  .integer({ max: 12, min: 2 })
  .chain((cols) => fc.tuple(fc.constant(cols), layoutArb(cols)));

const engineOptions = (compactor: Compactor, cols: number) => ({
  cols,
  compactor,
  containerHeight: 100_000,
  containerPadding: [0, 0, 0, 0] as [number, number, number, number],
  containerWidth: cols * 100,
  gap: [0, 0, 0, 0] as [number, number, number, number],
  maxRows: 10_000,
  rowHeight: 10,
});

const packing: Record<string, Compactor> = {
  fastHorizontal: fastHorizontalCompactor,
  fastVertical: fastVerticalCompactor,
  horizontal: horizontalCompactor,
  vertical: verticalCompactor,
};

describe("compact", () => {
  for (const [name, compactor] of Object.entries(packing)) {
    it(`${name}: packs any layout into a valid one, once`, async () => {
      await fc.assert(
        fc.property(colsAndLayout, ([cols, layout]) => {
          fc.pre(staticsDoNotOverlap(layout));
          const out = compactor.compact(cloneLayout(layout), cols);
          expect(out).toHaveLength(layout.length);
          expect(outOfBounds(out, cols)).toEqual([]);
          expect(overlapping(out)).toEqual([]);
          expect(geometry(compactor.compact(cloneLayout(out), cols))).toEqual(
            geometry(out)
          );
          expect(geometry(out.filter((item) => item.static))).toEqual(
            geometry(layout.filter((item) => item.static))
          );
        }),
        { numRuns: 300 }
      );
    });
  }

  // The fast compactors are documented as faster versions of the normal
  // ones, so on a valid layout they must produce the same result.
  for (const [name, normal, fast] of [
    ["vertical", verticalCompactor, fastVerticalCompactor],
    ["horizontal", horizontalCompactor, fastHorizontalCompactor],
  ] as const) {
    it(`fast ${name} gives the same layout as ${name}`, async () => {
      await fc.assert(
        fc.property(colsAndLayout, ([cols, layout]) => {
          fc.pre(overlapping(layout).length === 0);
          expect(geometry(fast.compact(cloneLayout(layout), cols))).toEqual(
            geometry(normal.compact(cloneLayout(layout), cols))
          );
        }),
        { numRuns: 300 }
      );
    });
  }
});

describe("reflow repairs layouts from user JSON", () => {
  // Validation accepts any finite x and y, so a saved layout can hold items
  // off the grid, wider than the grid, or on top of each other.
  const malformed = fc.array(
    fc.record({
      h: fc.integer({ max: 5, min: 1 }),
      isStatic: fc.boolean(),
      w: fc.integer({ max: 40, min: 1 }),
      x: fc.integer({ max: 40, min: -20 }),
      y: fc.integer({ max: 40, min: -20 }),
    }),
    { maxLength: 8 }
  );

  for (const [name, compactor] of Object.entries(packing)) {
    it(`${name}: every item ends in bounds with no overlap`, async () => {
      await fc.assert(
        fc.property(malformed, (items) => {
          const layout = items.map(({ isStatic, ...item }, index) => ({
            id: `i${index}`,
            ...item,
            ...(isStatic ? { static: true } : {}),
          }));
          const engine = createLayoutEngine(engineOptions(compactor, 6));
          engine.setState({ layout });
          engine.commands.reflow();
          const out = engine.getState().layout;
          expect(outOfBounds(out, 6)).toEqual([]);
          expect(overlapping(out)).toEqual([]);
        }),
        { numRuns: 300 }
      );
    });
  }
});

describe("responsive layouts", () => {
  it("derives a valid layout for a breakpoint with any column count", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ max: 12, min: 1 }),
        fc.integer({ max: 12, min: 1 }).chain(layoutArb),
        (cols, layout) => {
          fc.pre(staticsDoNotOverlap(layout));
          const out = findOrGenerateResponsiveLayout(
            { lg: layout },
            { lg: 1200, sm: 0 },
            "sm",
            "lg",
            cols,
            verticalCompactor
          );
          expect(out).toHaveLength(layout.length);
          expect(outOfBounds(out, cols)).toEqual([]);
          expect(overlapping(out)).toEqual([]);
        }
      ),
      { numRuns: 300 }
    );
  });
});

describe("grid and pixel maths", () => {
  it("converts grid units to pixels and back without drift", async () => {
    await fc.assert(
      fc.property(
        fc.record({
          cols: fc.integer({ max: 24, min: 1 }),
          gapX: fc.integer({ max: 32, min: 0 }),
          gapY: fc.integer({ max: 32, min: 0 }),
          padding: fc.integer({ max: 40, min: 0 }),
          rowHeight: fc.integer({ max: 200, min: 5 }),
          width: fc.integer({ max: 3000, min: 200 }),
        }),
        fc.record({
          h: fc.integer({ max: 10, min: 1 }),
          w: fc.integer({ max: 24, min: 1 }),
          x: fc.integer({ max: 23, min: 0 }),
          y: fc.integer({ max: 50, min: 0 }),
        }),
        (grid, item) => {
          const params = {
            cols: grid.cols,
            containerPadding: [
              grid.padding,
              grid.padding,
              grid.padding,
              grid.padding,
            ] as [number, number, number, number],
            containerWidth: grid.width,
            gap: [grid.gapY, grid.gapX, grid.gapY, grid.gapX] as [
              number,
              number,
              number,
              number,
            ],
            maxRows: 1000,
            rowHeight: grid.rowHeight,
          };
          const colWidth =
            (grid.width - grid.gapX * (grid.cols - 1) - 2 * grid.padding) /
            grid.cols;
          fc.pre(colWidth >= 4);
          const x = Math.min(item.x, grid.cols - 1);
          const w = Math.min(item.w, grid.cols - x);
          const position = calcGridItemPosition(params, x, item.y, w, item.h);
          expect(
            calcXY(params, position.top, position.left, w, item.h)
          ).toEqual({ x, y: item.y });
          expect(calcWHRaw(params, position.width, position.height)).toEqual({
            h: item.h,
            w,
          });
        }
      ),
      { numRuns: 500 }
    );
  });
});

describe("termination", () => {
  // Collision resolution recurses and compaction loops until no collision
  // is left. On 40-item layouts with random moves, every compactor must
  // finish well inside a frame budget.
  it("compaction and moves finish quickly on large layouts", async () => {
    const compactors = [...Object.values(packing), noCompactor];
    await fc.assert(
      fc.property(
        fc.integer({ max: compactors.length - 1, min: 0 }),
        layoutArb(12),
        fc.array(
          fc.record({
            index: fc.nat(),
            x: fc.integer({ max: 15, min: -3 }),
            y: fc.integer({ max: 40, min: -3 }),
          }),
          { maxLength: 20 }
        ),
        (compactorIndex, base, moves) => {
          const layout: LayoutItem[] = [];
          for (let copy = 0; copy < 5; copy++) {
            for (const item of base) {
              layout.push({
                ...item,
                id: `${item.id}-${copy}`,
                y: item.y + copy * 10,
              });
            }
          }
          fc.pre(layout.length > 0 && staticsDoNotOverlap(layout));
          const engine = createLayoutEngine(
            engineOptions(compactors[compactorIndex], 12)
          );
          const start = performance.now();
          engine.setState({ layout });
          engine.commands.reflow();
          for (const move of moves) {
            engine.commands.move({
              id: layout[move.index % layout.length].id,
              type: "move",
              x: move.x,
              y: move.y,
            });
          }
          expect(performance.now() - start).toBeLessThan(1000);
        }
      ),
      { numRuns: 100 }
    );
  });
});
