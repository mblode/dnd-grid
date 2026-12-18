import { expect, type Locator, type Page, test } from "@playwright/test";

// The drag placeholder shares the item's id, so match only the real item.
const item = (page: Page, id: string) =>
  page.locator(`.dnd-grid-item-content[data-dnd-grid-item-id="${id}"]`);

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox();
  if (!rect) {
    throw new Error("element has no box");
  }
  return rect;
};

// Waits for the item to come to rest before reading positions: drag release
// runs a JS spring (data-settling), and resize release runs a 200ms CSS
// transform transition from the pointer's pixel position to the grid cell
// (base.css), which no data attribute reports. A stalled frame on a busy CI
// runner can hold that transition on its first frame for longer than one
// poll, so box stability alone is not enough; wait for the animations too.
const settled = async (locator: Locator) => {
  await expect(locator).not.toHaveAttribute("data-settling", "true");
  await expect(locator).not.toHaveAttribute("data-dragging", "true");
  await expect(locator).not.toHaveAttribute("data-resizing", "true");
  await expect
    .poll(() =>
      locator.evaluate(
        (el) =>
          // Finished animations with fill: forwards stay listed; skip them.
          el
            .getAnimations({ subtree: true })
            .filter((animation) => animation.playState !== "finished").length
      )
    )
    .toBe(0);
  let previous = await box(locator);
  await expect
    .poll(async () => {
      const next = await box(locator);
      const same =
        Math.abs(next.x - previous.x) < 0.5 &&
        Math.abs(next.y - previous.y) < 0.5 &&
        Math.abs(next.width - previous.width) < 0.5 &&
        Math.abs(next.height - previous.height) < 0.5;
      previous = next;
      return same;
    })
    .toBe(true);
  return box(locator);
};

const open = async (page: Page, slug: string) => {
  await page.goto(`/dnd-grid/examples/${slug}?embed=1`);
  await expect(page.locator("[data-dnd-grid-item]").first()).toBeVisible();
};

const drag = async (
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number }
) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // Several steps so the drag threshold and pointer tracking engage.
  await page.mouse.move(to.x, to.y, { steps: 20 });
  await page.mouse.up();
};

test.describe("drag", () => {
  test("moves an item to the column it is dropped on", async ({ page }) => {
    await open(page, "basic-example");
    const a = item(page, "a");
    const d = item(page, "d");
    const start = await settled(a);
    const target = await settled(d);

    await drag(
      page,
      { x: start.x + start.width / 2, y: start.y + start.height / 2 },
      {
        x: target.x + target.width / 2,
        y: target.y + target.height + start.height / 2 + 10,
      }
    );

    const end = await settled(a);
    expect(Math.abs(end.x - target.x)).toBeLessThan(4);
  });
});

test.describe("resize", () => {
  const handle = (locator: Locator, axis: string) =>
    locator.locator(`.react-resizable-handle-${axis}`);

  // Item c sits at x 6, w 3, h 2 in a 12-column grid with free space to its
  // right and below. Each handle drags one column/row outward.
  const cases = [
    { axis: "e", dx: 1, dy: 0, grows: "width" },
    { axis: "s", dx: 0, dy: 1, grows: "height" },
    { axis: "se", dx: 1, dy: 1, grows: "both" },
  ] as const;

  for (const { axis, dx, dy, grows } of cases) {
    test(`grows from the ${axis} handle`, async ({ page }) => {
      await open(page, "resizable-handles-example");
      const c = item(page, "c");
      const before = await settled(c);
      const colWidth = before.width / 3;
      const rowHeight = before.height / 2;
      const grip = await box(handle(c, axis));

      await drag(
        page,
        { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 },
        {
          x: grip.x + grip.width / 2 + dx * colWidth,
          y: grip.y + grip.height / 2 + dy * rowHeight,
        }
      );

      const after = await settled(c);
      if (grows === "width" || grows === "both") {
        expect(after.width).toBeGreaterThan(before.width + colWidth / 2);
      }
      if (grows === "height" || grows === "both") {
        expect(after.height).toBeGreaterThan(before.height + rowHeight / 2);
      }
      // The left and top edges stay put for east and south handles.
      expect(Math.abs(after.x - before.x)).toBeLessThan(2);
      expect(Math.abs(after.y - before.y)).toBeLessThan(2);
    });
  }

  // Item b sits at x 3 with item a to its left, so shrink it from the west
  // handle: the left edge moves right and the right edge stays put.
  test("shrinks from the w handle, keeping the right edge", async ({
    page,
  }) => {
    await open(page, "resizable-handles-example");
    const b = item(page, "b");
    const before = await settled(b);
    const colWidth = before.width / 3;
    const grip = await box(handle(b, "w"));

    await drag(
      page,
      { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 },
      { x: grip.x + grip.width / 2 + colWidth, y: grip.y + grip.height / 2 }
    );

    const after = await settled(b);
    expect(after.width).toBeLessThan(before.width - colWidth / 2);
    expect(
      Math.abs(after.x + after.width - (before.x + before.width))
    ).toBeLessThan(2);
  });

  test("shrinks from the n handle, keeping the bottom edge", async ({
    page,
  }) => {
    await open(page, "resizable-handles-example");
    const c = item(page, "c");
    const before = await settled(c);
    const rowHeight = before.height / 2;
    const grip = await box(handle(c, "n"));

    await drag(
      page,
      { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 },
      { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 + rowHeight }
    );

    const after = await settled(c);
    expect(after.height).toBeLessThan(before.height - rowHeight / 2);
  });
});

test.describe("keyboard", () => {
  test("Space picks up, arrows move one column, Space drops", async ({
    page,
  }) => {
    await open(page, "basic-example");
    const d = item(page, "d");
    const before = await settled(d);
    const colWidth = before.width / 3;

    await d.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Space");

    const after = await settled(d);
    expect(Math.abs(after.x - (before.x - colWidth))).toBeLessThan(4);
  });

  test("Escape cancels a keyboard move", async ({ page }) => {
    await open(page, "basic-example");
    const d = item(page, "d");
    const before = await settled(d);

    await d.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Escape");

    const after = await settled(d);
    expect(Math.abs(after.x - before.x)).toBeLessThan(2);
    expect(Math.abs(after.y - before.y)).toBeLessThan(2);
  });
});

test.describe("static items", () => {
  test("cannot be dragged and have no resize handles", async ({ page }) => {
    await open(page, "static-elements-example");
    const pinned = item(page, "0");
    const before = await settled(pinned);

    await drag(
      page,
      { x: before.x + before.width / 2, y: before.y + before.height / 2 },
      { x: before.x + before.width * 2, y: before.y + before.height * 2 }
    );

    const after = await settled(pinned);
    expect(after).toEqual(before);
    // Handles stay in the DOM but are hidden when an item is not resizable.
    await expect(pinned).not.toHaveAttribute("data-resizable", /.*/);
    const handles = await pinned.locator(".react-resizable-handle").all();
    await Promise.all(handles.map((handle) => expect(handle).toBeHidden()));
  });

  test("stay put when another item is dropped on them", async ({ page }) => {
    await open(page, "static-elements-example");
    const pinned = item(page, "2");
    const mover = item(page, "1");
    const pinnedBefore = await settled(pinned);
    const start = await settled(mover);

    await drag(
      page,
      { x: start.x + start.width / 2, y: start.y + start.height / 2 },
      {
        x: pinnedBefore.x + pinnedBefore.width / 2,
        y: pinnedBefore.y + pinnedBefore.height / 2,
      }
    );

    expect(await settled(pinned)).toEqual(pinnedBefore);
  });
});
