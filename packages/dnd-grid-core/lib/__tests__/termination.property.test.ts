// Termination: collision resolution recurses and compaction loops until no
// collision is left, so a bug there hangs the page. Kept apart from the
// other property tests so the mutation run (which only checks results) can
// leave it out.

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  horizontalCompactor,
  noCompactor,
  verticalCompactor,
} from "../compactors";
import { fastHorizontalCompactor, fastVerticalCompactor } from "../extras";
import { createLayoutEngine } from "../layout-engine";
import type { LayoutItem } from "../types";
import { collides } from "../utils";

const compactors = [
  verticalCompactor,
  horizontalCompactor,
  fastVerticalCompactor,
  fastHorizontalCompactor,
  noCompactor,
];

const staticsDoNotOverlap = (layout: LayoutItem[]) => {
  const statics = layout.filter((item) => item.static);
  return statics.every((a, i) =>
    statics.slice(i + 1).every((b) => !collides(a, b))
  );
};

const layoutArb = fc
  .array(
    fc.record({
      h: fc.integer({ max: 3, min: 1 }),
      isStatic: fc.boolean(),
      w: fc.integer({ max: 12, min: 1 }),
      x: fc.integer({ max: 11, min: 0 }),
      y: fc.integer({ max: 8, min: 0 }),
    }),
    { maxLength: 8 }
  )
  .map((items) =>
    items.map(({ h, isStatic, w, x, y }, index) => ({
      h,
      id: `i${index}`,
      w: Math.min(w, 12 - x),
      x,
      y,
      ...(isStatic ? { static: true } : {}),
    }))
  );

describe("termination", () => {
  // On 40-item layouts with random moves, every compactor must finish well
  // inside a frame budget.
  it("compaction and moves finish quickly on large layouts", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ max: compactors.length - 1, min: 0 }),
        layoutArb,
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
          const engine = createLayoutEngine({
            cols: 12,
            compactor: compactors[compactorIndex],
            containerHeight: 100_000,
            containerPadding: [0, 0, 0, 0],
            containerWidth: 1200,
            gap: [0, 0, 0, 0],
            maxRows: 10_000,
            rowHeight: 10,
          });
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
