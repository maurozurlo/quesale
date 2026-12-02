import {marked} from "marked";
import sanitizeHtml from "sanitize-html";

/** Render Strapi rich text (markdown) to sanitized HTML. */
export function parseMarkdown(data: string | undefined | null) {
  if (!data) return "";

  return sanitizeHtml(marked.parse(data, {async: false, breaks: true}), {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img"],
  });
}
