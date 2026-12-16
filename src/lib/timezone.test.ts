import { describe, expect, it } from "vitest";
import { addCalendarDays, addCalendarMonths, dateTimeInTimezoneToISO, dateTimeInputValue, firstDayOfMonth, nextMonthFirstDay } from "@/lib/timezone";

describe("timezone helpers", () => {
  it("converts a profile-local time to the matching UTC instant", () => {
    const instant = dateTimeInTimezoneToISO("2026-12-15T09:30", "Asia/Karachi");
    expect(instant).toBe("2026-12-15T04:30:00.000Z");
    expect(dateTimeInputValue(instant, "Asia/Karachi")).toBe("2026-12-15T09:30");
  });

  it("applies daylight saving offsets and rejects a local time in a spring gap", () => {
    expect(dateTimeInTimezoneToISO("2026-07-01T09:00", "America/New_York")).toBe("2026-07-01T13:00:00.000Z");
    expect(() => dateTimeInTimezoneToISO("2026-03-08T02:30", "America/New_York")).toThrow(/daylight saving/);
  });

  it("moves calendar dates without shifting local wall-clock days across months", () => {
    expect(addCalendarDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addCalendarMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(firstDayOfMonth("2026-12-15")).toBe("2026-12-01");
    expect(nextMonthFirstDay("2026-12-15")).toBe("2027-01-01");
  });
});
