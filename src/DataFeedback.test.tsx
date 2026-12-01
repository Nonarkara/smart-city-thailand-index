import { render, screen } from "@testing-library/react";
import DataFeedback from "./DataFeedback";

describe("DataFeedback", () => {
  it("says where a message is stored before anyone sends one", () => {
    for (const [locale, text] of [["en", /Google Sheet/], ["th", /Google Sheet/], ["zh", /Google 表格/]] as const) {
      const { unmount } = render(<DataFeedback locale={locale} />);
      const box = screen.getByRole("textbox");
      const note = document.getElementById(box.getAttribute("aria-describedby") ?? "");
      expect(note).toHaveTextContent(text);
      unmount();
    }
  });
});
