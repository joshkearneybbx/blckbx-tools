/**
 * Turns a finished blog draft into the "Send to Wagtail for review" request from the website's
 * handover spec (blckbx-website docs/blog-creator-wagtail-handover-spec-2026-11-05.md, PHNX-522).
 * Pure: no network, so it is tested directly.
 */

export interface HandoverPayload {
  draft_id: string;
  title: string;
  slug: string;
  seo_title?: string;
  search_description?: string;
  standfirst?: string;
  category_slug: string;
  author_id: null;
  body_markdown: string;
  cover_image?: { url: string; alt: string; generator: string; prompt: string };
  editor_notes: string;
}

export type HandoverResult = { ok: true; payload: HandoverPayload } | { ok: false; problems: string[] };

/** The website's blog categories (names the writer uses → Wagtail slugs). The editor can change it in Wagtail. */
export const BLOG_CATEGORIES: Record<string, string> = {
  'blckbx guides': 'blckbx-guides',
  'family life': 'family-life',
  'home and life admin': 'home-life-admin',
  'home life admin': 'home-life-admin',
  'lifestyle and wellbeing': 'lifestyle-wellbeing',
  'lifestyle wellbeing': 'lifestyle-wellbeing',
  news: 'news',
};
const FALLBACK_CATEGORY = 'blckbx-guides';

const IMAGE_HOSTS = /^https:\/\/([a-z0-9-]+\.)*fal\.(media|ai|run)\//i;

function readYaml(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of block.split('\n')) {
    const m = line.match(/^([a-z_]+):\s*(.*)$/i);
    if (m) out[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function categorySlug(raw: string | undefined): string {
  const key = (raw ?? '').toLowerCase().replace(/\(.*?\)/g, '').replace(/&/g, 'and').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (BLOG_CATEGORIES[key]) return BLOG_CATEGORIES[key];
  const hit = Object.keys(BLOG_CATEGORIES).find((name) => key.includes(name));
  return hit ? BLOG_CATEGORIES[hit] : FALLBACK_CATEGORY;
}

/** The cover photo from the run's image tool, if one was made. */
export function coverFrom(toolOutputs: { toolName: string; output?: string; args?: unknown }[]): { url: string; alt: string; prompt: string } | null {
  for (const t of [...toolOutputs].reverse()) {
    if (t.toolName !== 'generate_blog_image' || !t.output) continue;
    const m = t.output.match(/!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)/);
    if (m && IMAGE_HOSTS.test(m[2])) {
      const args = (t.args ?? {}) as { prompt?: string };
      return { alt: m[1], url: m[2], prompt: String(args.prompt ?? '') };
    }
  }
  return null;
}

/**
 * A draft's parts: the details block (title, slug…), the article from its first ## heading (no H1),
 * and the notes for the editor after the final "---". Lenient: used for copying as well as sending.
 */
export function splitDraft(output: string): { meta: Record<string, string>; hasDetails: boolean; body: string; notes: string; title: string } {
  const yamlMatch = output.match(/```ya?ml\s*\n([\s\S]*?)```/);
  const meta = yamlMatch ? readYaml(yamlMatch[1]) : {};
  const afterYaml = yamlMatch ? output.slice((yamlMatch.index ?? 0) + yamlMatch[0].length) : output;
  const notesAt = afterYaml.search(/\n-{3,}\s*\n+#{1,3}\s*Notes for the editor/i);
  let body = (notesAt >= 0 ? afterYaml.slice(0, notesAt) : afterYaml).trim();
  const notes = notesAt >= 0 ? afterYaml.slice(notesAt).replace(/^\s*-{3,}\s*/, '').trim() : '';
  const firstH2 = body.search(/^##\s/m);
  if (firstH2 > 0) body = body.slice(firstH2);
  body = body.replace(/^#\s.*\n+/m, '').trim();
  const title = meta.title || (output.match(/^#\s+(.+)$/m)?.[1] ?? '').trim();
  return { meta, hasDetails: Boolean(yamlMatch), body, notes, title };
}

/**
 * Reads the draft's three parts: the YAML block, the article (from the first ## heading), and the
 * notes for the editor after the final "---".
 */
export function buildHandover(
  draftId: string,
  output: string,
  cover: { url: string; alt: string; prompt: string; credit?: string } | null,
  /** Where the photo came from, e.g. "fal google/nano-banana-2.1" or "Unsplash: photo by …". */
  generator: string
): HandoverResult {
  const problems: string[] = [];
  const { meta, hasDetails, body, notes, title } = splitDraft(output);
  if (!hasDetails) problems.push('The draft has no details block (title, slug and so on) at the top. Ask the writer to add it.');
  if (!title) problems.push('The draft has no title.');
  if (!/^##\s/m.test(body)) problems.push('The article has no sections.');
  if (!/^##\s+How BlckBx can help\s*$/im.test(body)) problems.push('The article is missing its "How BlckBx can help" section.');

  if (problems.length) return { ok: false, problems };
  const dashes = (body.match(/[\u2013\u2014]/g) ?? []).length;
  const extra = [
    dashes ? `Dashes to remove (house style): ${dashes} em or en ${dashes === 1 ? 'dash' : 'dashes'} in the article, including the Sources list.` : '',
    meta.need ? `Need it serves: ${meta.need}` : '', meta.category ? `Suggested category: ${meta.category}` : '', meta.cover_alt && !cover ? `Suggested cover photo: ${meta.cover_alt}` : '', cover?.credit ? `Cover photo credit: ${cover.credit}` : '']
    .filter(Boolean)
    .join('\n');
  return {
    ok: true,
    payload: {
      draft_id: draftId,
      title: title.slice(0, 255),
      slug: slugify(meta.slug || title),
      ...(meta.seo_title ? { seo_title: meta.seo_title.slice(0, 255) } : {}),
      ...(meta.search_description ? { search_description: meta.search_description } : {}),
      ...(meta.standfirst ? { standfirst: meta.standfirst } : {}),
      category_slug: categorySlug(meta.category),
      author_id: null,
      body_markdown: body,
      ...(cover ? { cover_image: { url: cover.url, alt: cover.alt || meta.cover_alt || title, generator, prompt: cover.prompt } } : {}),
      editor_notes: [notes, extra].filter(Boolean).join('\n\n'),
    },
  };
}

/** What the website said, in plain English. */
export function describeWagtailResponse(status: number): { ok: boolean; message: string } {
  switch (status) {
    case 200:
    case 201:
      return { ok: true, message: 'Sent. It is waiting in the website editor as an unpublished page.' };
    case 409:
      return { ok: false, message: 'Someone has already edited or published it in the website editor, so it was not changed. Carry on there.' };
    case 410:
      return { ok: false, message: 'The page was deleted in the website editor. Send it again to create a new one.' };
    case 400:
      return { ok: false, message: 'The website editor turned it down. Check the category and the cover photo, then try again.' };
    case 401:
    case 403:
      return { ok: false, message: "The website editor didn't accept the dashboard's key. Ask the tech team to check it." };
    default:
      return { ok: false, message: `The website editor couldn't be reached just now. Try again shortly.` };
  }
}
