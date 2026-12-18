// Property tests for the headless layout engine: random layouts, then random
// sequences of move, resize (all eight handles) and compact commands. After
// every command the layout must keep the promises in the docs. fast-check
// shrinks any failure to the shortest sequence that still breaks one.

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  horizontalCompactor,
  noCompactor,
  verticalCompactor,
  verticalOverlapCompactor,
} from "../compactors";
import { fastHorizontalCompactor, fastVerticalCompactor } from "../extras";
import { createLayoutEngine, type LayoutEngineOptions } from "../layout-engine";
import type { Compactor, Layout, ResizeHandleAxis } from "../types";
import { collides } from "../utils";

const COLS = 6;
const HANDLES: ResizeHandleAxis[] = [
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w",
  "nw",
];

const compactors: Record<string, Compactor> = {
  fastHorizontal: fastHorizontalCompactor,
  fastVertical: fastVerticalCompactor,
  horizontal: horizontalCompactor,
  none: noCompactor,
  vertical: verticalCompactor,
  verticalOverlap: verticalOverlapCompactor,
};

const options = (compactor: Compactor): LayoutEngineOptions => ({
  cols: COLS,
  compactor,
  containerHeight: 10_000,
  containerPadding: [0, 0, 0, 0],
  containerWidth: 600,
  gap: [0, 0, 0, 0],
  maxRows: 1000,
  rowHeight: 10,
});

// A starting layout with no overlaps: items stacked one per row band.
const layoutArb = fc
  .array(
    fc.record({
      h: fc.integer({ max: 3, min: 1 }),
      isStatic: fc.boolean(),
      w: fc.integer({ max: 3, min: 1 }),
      x: fc.integer({ max: COLS - 1, min: 0 }),
    }),
    { maxLength: 10, minLength: 1 }
  )
  .map((items) => {
    let y = 0;
    return items.map(({ h, isStatic, w, x }, index) => {
      const item = {
        h,
        id: `i${index}`,
        w: Math.min(w, COLS - x),
        x,
        y,
        ...(isStatic ? { static: true } : {}),
      };
      y += h;
      return item;
    });
  });

const commandArb = (count: number) =>
  fc.oneof(
    fc.record({
      index: fc.integer({ max: count - 1, min: 0 }),
      type: fc.constant("move" as const),
      x: fc.integer({ max: COLS + 2, min: -2 }),
      y: fc.integer({ max: 20, min: -2 }),
    }),
    fc.record({
      h: fc.integer({ max: 5, min: 1 }),
      handle: fc.constantFrom(...HANDLES),
      index: fc.integer({ max: count - 1, min: 0 }),
      type: fc.constant("resize" as const),
      w: fc.integer({ max: COLS + 2, min: 1 }),
    }),
    fc.record({ type: fc.constant("compact" as const) })
  );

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

const outOfBounds = (layout: Layout) =>
  layout
    .filter(
      (item) =>
        item.x < 0 ||
        item.y < 0 ||
        item.w < 1 ||
        item.h < 1 ||
        item.x + item.w > COLS
    )
    .map((item) => item.id);

for (const [name, compactor] of Object.entries(compactors)) {
  // noCompactor leaves items where they are put, so only compactors that
  // place items promise no overlap.
  const promisesNoOverlap = !compactor.allowOverlap && compactor.type !== null;
  // Compaction can only be idempotent when it does something.
  const compacts = !compactor.allowOverlap && compactor.type !== null;

  describe(`layout engine with the ${name} compactor`, () => {
    it("keeps its promises after any sequence of commands", async () => {
      await fc.assert(
        fc.property(
          layoutArb.chain((layout) =>
            fc.tuple(
              fc.constant(layout),
              fc.array(commandArb(layout.length), { maxLength: 25 })
            )
          ),
          ([layout, commands]) => {
            const engine = createLayoutEngine(options(compactor));
            engine.setState({ layout });
            engine.commands.compact();
            const statics = geometry(
              engine.getState().layout.filter((item) => item.static)
            );
            const ids = layout.map((item) => item.id).sort();

            for (const command of commands) {
              if (command.type === "move") {
                engine.commands.move({
                  id: `i${command.index}`,
                  type: "move",
                  x: command.x,
                  y: command.y,
                });
              } else if (command.type === "resize") {
                engine.commands.resize({
                  h: command.h,
                  handle: command.handle,
                  id: `i${command.index}`,
                  type: "resize",
                  w: command.w,
                });
              } else {
                engine.commands.compact();
              }

              const current = engine.getState().layout;
              expect(geometry(current).map((item) => item.id)).toEqual(ids);
              expect(outOfBounds(current)).toEqual([]);
              expect(geometry(current.filter((item) => item.static))).toEqual(
                statics
              );
              if (promisesNoOverlap) {
                expect(overlapping(current)).toEqual([]);
              }
              // The layout must survive JSON, which structuredClone does not test.
              // oxlint-disable-next-line unicorn/prefer-structured-clone
              expect(JSON.parse(JSON.stringify(current))).toEqual(current);

              if (compacts) {
                const before = geometry(current);
                engine.commands.compact();
                expect(geometry(engine.getState().layout)).toEqual(before);
              }
            }
          }
        ),
        { numRuns: 200 }
      );
    });
  });
}

// Resizing pins the edge opposite the handle: west handles keep the right
// edge, north handles the bottom edge, and east and south handles keep the
// left and top edges. Growth past column 0 or row 0 stops at the edge rather
// than sliding the item. One item and an overlap compactor, so nothing else
// moves it. Without the default constraints too, since grid bounds would
// otherwise clamp the size before the resize rule sees it.
describe("createLayoutEngine resize keeps the opposite edge", () => {
  it("for every handle and size", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ max: COLS - 1, min: 0 }),
        fc.integer({ max: 10, min: 0 }),
        fc.integer({ max: COLS, min: 1 }),
        fc.integer({ max: 4, min: 1 }),
        fc.integer({ max: 2 * COLS, min: 1 }),
        fc.integer({ max: 16, min: 1 }),
        fc.constantFrom(...HANDLES),
        fc.boolean(),
        (x, y, rawW, h, nextW, nextH, handle, withDefaults) => {
          const w = Math.min(rawW, COLS - x);
          const engine = createLayoutEngine({
            ...options(verticalOverlapCompactor),
            // The default grid-bounds constraint clamps first; without it the
            // resize rule alone has to stop at the edges.
            ...(withDefaults ? {} : { constraints: [] }),
          });
          engine.setState({ layout: [{ h, id: "a", w, x, y }] });
          engine.commands.resize({
            h: nextH,
            handle,
            id: "a",
            type: "resize",
            w: nextW,
          });
          const [after] = engine.getState().layout;

          expect(after.x).toBeGreaterThanOrEqual(0);
          expect(after.y).toBeGreaterThanOrEqual(0);
          // Only grid bounds caps the east side; without it the right edge may
          // pass cols, as it always could.
          if (withDefaults) {
            expect(after.x + after.w).toBeLessThanOrEqual(COLS);
          }
          if (handle.includes("w")) {
            expect(after.x + after.w).toBe(x + w);
          } else {
            expect(after.x).toBe(x);
          }
          if (handle.includes("n")) {
            expect(after.y + after.h).toBe(y + h);
          } else {
            expect(after.y).toBe(y);
          }
        }
      ),
      { numRuns: 500 }
    );
  });
});

// Reflow moves an item left of the grid to column 0 and keeps its width,
// capped at cols. It used to stretch such an item to the full grid width.
describe("createLayoutEngine reflow with a negative x", () => {
  it("keeps the width, capped at cols", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ max: -1, min: -3 * COLS }),
        fc.integer({ max: 10, min: 0 }),
        fc.integer({ max: 3 * COLS, min: 1 }),
        fc.integer({ max: 4, min: 1 }),
        (x, y, w, h) => {
          const engine = createLayoutEngine(options(verticalOverlapCompactor));
          engine.commands.reflow({
            layout: [{ h, id: "a", w, x, y }],
            type: "reflow",
          });
          const [after] = engine.getState().layout;

          expect(after.x).toBe(0);
          expect(after.w).toBe(Math.min(w, COLS));
          expect(after.h).toBe(h);
        }
      ),
      { numRuns: 500 }
    );
  });
});
