export type ToolSlug =
  | "foh"
  | "approval"
  | "research"
  | "content-hub"
  | "travel-hub"
  | "itinerary"
  | "shortlists"
  | "links"
  | "images"
  | "task-guide"
  | "big-purchases"
  | "meals"
  | "marketing";

export const TOOL_SLUGS: ToolSlug[] = [
  "foh",
  "approval",
  "research",
  "content-hub",
  "travel-hub",
  "itinerary",
  "shortlists",
  "links",
  "images",
  "task-guide",
  "big-purchases",
  "meals",
  "marketing",
];

/**
 * Paths served by a separate app on this same site (nginx forwards them), so
 * they need a full page load rather than an in-app route change.
 * /marketing: blckbx-growth-dashboard, which checks the "marketing" slug itself.
 */
export const SERVER_ROUTES = ["/marketing"];

export function isServerRoute(route: string): boolean {
  return SERVER_ROUTES.some((r) => route === r || route.startsWith(`${r}/`) || route.startsWith(`${r}?`));
}

/** Leaves the Tools app: another site, or another app on this site. */
export function isFullPageRoute(route: string): boolean {
  return route.startsWith("http") || isServerRoute(route);
}

export function isToolSlug(value: string): value is ToolSlug {
  return TOOL_SLUGS.includes(value as ToolSlug);
}
