import { cleanHtml } from "./html";
import { plain } from "./serialize";

/** Active rows in the admin-chosen order. */
export const VISIBLE = { where: { is_active: true }, orderBy: [{ sort_order: "asc" }, { id: "asc" }] };

/**
 * The storefront reads `image`; the admin panel stores the upload as `thumbnail`. The content goes
 * into the page as HTML, so it is cleaned here too: older and imported posts never passed the editor.
 */
export const presentBlog = (blog) => ({ ...plain(blog), content: cleanHtml(blog.content), image: blog.thumbnail });
