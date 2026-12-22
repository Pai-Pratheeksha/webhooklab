import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  calculateRetryDelay,
} from "../../src/utils/retry-delay.js";

describe("Delivery retry delay", () => {
  it.each([
    [1, 5000],
    [2, 10000],
    [3, 20000],
    [4, 40000],
  ])(
    "preserves the minimum delay for attempt %i",
    (attempt, expected) => {
      vi.spyOn(Math, "random").mockReturnValue(0);

      expect(
        calculateRetryDelay(attempt)
      ).toBe(expected);
    }
  );

  it("adds positive jitter", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);

    expect(calculateRetryDelay(1)).toBe(5500);
    expect(calculateRetryDelay(2)).toBe(11000);
    expect(calculateRetryDelay(3)).toBe(22000);
  });

  it("keeps jitter within the configured range", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999);

    const delay = calculateRetryDelay(1);

    expect(delay).toBeGreaterThan(5000);
    expect(delay).toBeLessThan(6000);
  });

  it("never exceeds the maximum retry delay", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999);

    expect(calculateRetryDelay(7)).toBe(300000);
    expect(calculateRetryDelay(100)).toBe(300000);
  });
});