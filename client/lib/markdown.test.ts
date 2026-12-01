import {describe, expect, it} from "vitest";

import {parseMarkdown} from "./markdown";

describe("parseMarkdown", () => {
  it("returns an empty string for missing content", () => {
    expect(parseMarkdown(null)).toBe("");
    expect(parseMarkdown(undefined)).toBe("");
    expect(parseMarkdown("")).toBe("");
  });

  it("renders markdown", () => {
    const html = parseMarkdown("**Karaoke** en [Magenta](https://example.com)");

    expect(html).toContain("<strong>Karaoke</strong>");
    expect(html).toContain('<a href="https://example.com">Magenta</a>');
  });

  it("keeps images", () => {
    expect(parseMarkdown("![poster](https://example.com/p.jpg)")).toContain(
      '<img src="https://example.com/p.jpg" alt="poster" />',
    );
  });

  it("strips scripts and event handlers", () => {
    const html = parseMarkdown('<script>alert(1)</script><img src="x" onerror="alert(1)">');

    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).toContain('<img src="x" />');
  });

  it("drops javascript: URLs from links", () => {
    expect(parseMarkdown("[x](javascript:alert(1))").trim()).toBe("<p><a>x</a></p>");
  });
});
