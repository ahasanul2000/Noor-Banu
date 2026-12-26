import "server-only";
import sanitizeHtml from "sanitize-html";

// What a blog post may contain. Anything that could run code or cover the page is dropped:
// scripts, event handlers, javascript: links, frames, forms and most inline styles.
const OPTIONS = {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img"],
    allowedAttributes: {
        a: ["href", "title", "target", "rel"],
        img: ["src", "alt", "title", "width", "height", "loading"],
        td: ["colspan", "rowspan"],
        th: ["colspan", "rowspan"],
        "*": ["style"],
    },
    // The formatting that pasted text and the editor's own buttons use.
    allowedStyles: {
        "*": {
            "text-align": [/^(left|right|center|justify)$/],
            "font-weight": [/^(bold|normal|[1-9]00)$/],
            "font-style": [/^(italic|normal)$/],
            "text-decoration": [/^(underline|line-through|none)$/],
        },
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https", "data"] }, // a pasted picture is a data: URL
    allowProtocolRelative: false,
    transformTags: {
        // A page opened in a new tab must not be able to control this one.
        a: (tagName, attribs) => ({ tagName, attribs: attribs.target ? { ...attribs, rel: "noopener noreferrer" } : attribs }),
    },
};

/** HTML written in the admin's rich text editor, made safe to put in a page. */
export const cleanHtml = (html) => (html ? sanitizeHtml(String(html), OPTIONS) : html);
