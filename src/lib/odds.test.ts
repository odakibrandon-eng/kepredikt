import { describe, expect, it } from "vitest";
import { decimalOdds, potentialPayout, validateStake, yesProbability } from "./odds";

describe("odds", () => {
  it("even pools give 2.00x on both sides", () => {
    expect(decimalOdds("yes", 5000, 5000)).toBe(2);
    expect(decimalOdds("no", 5000, 5000)).toBe(2);
  });

  it("a likely outcome pays less, an unlikely one pays more", () => {
    expect(yesProbability(7500, 2500)).toBe(0.75);
    expect(decimalOdds("yes", 7500, 2500)).toBe(1.33);
    expect(decimalOdds("no", 7500, 2500)).toBe(4);
  });

  it("odds are capped between 1.02x and 50x", () => {
    expect(decimalOdds("yes", 999_900, 100)).toBe(1.02);
    expect(decimalOdds("no", 999_900, 100)).toBe(50);
  });

  it("payout is stake times locked odds", () => {
    expect(potentialPayout(250, 1.33)).toBe(332.5);
  });

  it("stake must be at least KES 10 and within balance", () => {
    expect(validateStake(5, 1000)).toMatch(/Minimum/);
    expect(validateStake(500, 100)).toMatch(/Not enough/);
    expect(validateStake(100, 100)).toBeNull();
  });
});
