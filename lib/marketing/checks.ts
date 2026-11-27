/** OpenSEO website-check wording in plain English, for the browser and the server. */

/** OpenSEO's check names, in plain English. Unknown ones keep OpenSEO's own wording. */
export const CHECKS: Record<string, string> = {
  'Missing meta description': 'Pages with no description for Google to show under the title',
  'Duplicate title': 'Pages sharing the same title as another page',
  'Images missing alt text': 'Images with no description for people using screen readers',
  'Thin content': 'Pages with very little text',
  'Heading levels skip': 'Headings that skip a level (for example, a main heading followed by a small one)',
  'Title too long': 'Titles too long for Google to show in full',
  'Meta description too long': 'Descriptions too long for Google to show in full',
  'Missing title': 'Pages with no title',
  'Broken link': 'Links to pages that no longer exist',
  'Missing H1': 'Pages with no main heading',
};
export const SEVERITY: Record<string, { label: string; order: number }> = {
  critical: { label: 'Urgent', order: 0 },
  warning: { label: 'Worth fixing', order: 1 },
  info: { label: 'Minor', order: 2 },
};

