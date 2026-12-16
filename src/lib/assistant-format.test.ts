import { describe, expect, it } from "vitest";
import { formatAssistantMessage } from "@/lib/assistant-format";

describe("formatAssistantMessage", () => {
  it("turns common Markdown syntax into readable chat text", () => {
    expect(formatAssistantMessage("## Next steps\n\n- **Study** for the exam\n- [Open guide](https://example.com/guide)\n\nUse `flash cards`."))
      .toBe("Next steps\n\n• Study for the exam\n• Open guide (https://example.com/guide)\n\nUse flash cards.");
  });

  it("removes escaped formatting markers and decodes common spaces", () => {
    expect(formatAssistantMessage("The title is \\*complete ai\\*&#x20;with notes."))
      .toBe("The title is complete ai with notes.");
  });
});
