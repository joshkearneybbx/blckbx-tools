import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  Instagram,
  LayoutDashboard,
  ClipboardCheck,
  Search,
  Plane,
  MapPin,
  ListChecks,
  Link2,
  Image as ImageIcon,
  BookOpen,
  ShoppingBag,
  UtensilsCrossed,
  BarChart3,
  Pin,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { pb } from "@/lib/pocketbase";
import { isFullPageRoute, isToolSlug, type ToolSlug } from "@/lib/tool-access";

const GROUPS = ["Content & growth", "Client work", "Travel", "Operations", "Library"] as const;
type Group = (typeof GROUPS)[number];

interface Pillar {
  /** Matches /images/tools/<slug>.jpg. */
  slug: string;
  /** Access check, usage logging and the pin key. */
  toolSlug: ToolSlug;
  route: string;
  label: string;
  description: string;
  group: Group;
  Icon: LucideIcon;
  badge?: string;
  /** Extra words people search for, beyond the name and description. */
  keywords?: string[];
}

const PILLARS: Pillar[] = [
  {
    slug: "content-hub",
    toolSlug: "content-hub",
    route: "/content-hub",
    label: "Content Hub",
    description: "Build content out of the latest trends",
    group: "Content & growth",
    Icon: Instagram,
    badge: "New",
    keywords: ["instagram", "posts", "social", "trends", "reels"],
  },
  {
    slug: "marketing",
    toolSlug: "marketing",
    route: "/marketing",
    label: "Marketing",
    description: "Sign-ups, emails, BlckBook and website numbers in one place",
    group: "Content & growth",
    Icon: BarChart3,
    badge: "New",
    keywords: ["analytics", "stats", "numbers", "signups", "growth", "email"],
  },
  {
    slug: "approval-catalogue",
    toolSlug: "approval",
    route: "/approval",
    label: "Approval Catalogue",
    description: "Approve and reject items into BlckBook",
    group: "Client work",
    Icon: ClipboardCheck,
    keywords: ["review", "queue", "blckbook", "approve", "reject"],
  },
  {
    slug: "research-hub",
    toolSlug: "research",
    route: "/research",
    label: "Recommendations",
    description: "Search the database for items, find partners, log client interests",
    group: "Client work",
    Icon: Search,
    keywords: ["research", "search", "database", "partners", "interests", "manager"],
  },
  {
    slug: "task-guide",
    toolSlug: "task-guide",
    route: "/task-guide",
    label: "Task Guide",
    description: "Step-by-step task walkthroughs with partner lookups and saved drafts.",
    group: "Client work",
    Icon: BookOpen,
    badge: "Testing",
    keywords: ["guide", "walkthrough", "steps", "how to", "checklist"],
  },
  {
    slug: "travel-hub",
    toolSlug: "travel-hub",
    route: "/travel-hub",
    label: "Travel Hub",
    description: "Make Booking and Quote documents for client needs",
    group: "Travel",
    Icon: Plane,
    keywords: ["quote", "booking", "travel", "documents", "pdf"],
  },
  {
    slug: "itineraries",
    toolSlug: "itinerary",
    route: "/itinerary",
    label: "Itineraries",
    description: "Create Itineraries, Lists and Option documents for clients",
    group: "Travel",
    Icon: MapPin,
    keywords: ["itinerary", "plan", "trip", "schedule", "options"],
  },
  {
    slug: "shortlists",
    toolSlug: "shortlists",
    route: "/shortlists",
    label: "Shortlists",
    description: "Curated comparison lists for clients",
    group: "Travel",
    Icon: ListChecks,
    keywords: ["compare", "comparison", "options", "list"],
  },
  {
    slug: "foh-dashboard",
    toolSlug: "foh",
    route: "https://foh-dashboard.blckbx.co.uk/",
    label: "FOH Dashboard",
    description: "Central hub for FOH assistants to track all their clients data",
    group: "Operations",
    Icon: LayoutDashboard,
    keywords: ["front of house", "clients", "operations", "data"],
  },
  {
    slug: "big-purchases",
    toolSlug: "big-purchases",
    route: "/big-purchases",
    label: "Big Purchases",
    description: "Log big purchases before you make them",
    group: "Operations",
    Icon: ShoppingBag,
    keywords: ["spend", "buy", "purchase", "approval", "log"],
  },
  {
    slug: "links",
    toolSlug: "links",
    route: "/links",
    label: "Links",
    description: "Upload and archive useful client links",
    group: "Library",
    Icon: Link2,
    badge: "New",
    keywords: ["urls", "bookmarks", "archive", "reference"],
  },
  {
    slug: "images",
    toolSlug: "images",
    route: "/images",
    label: "Images",
    description: "Upload images and copy public URLs for HTML",
    group: "Library",
    Icon: ImageIcon,
    keywords: ["photos", "upload", "url", "html", "media"],
  },
  {
    slug: "meals",
    toolSlug: "meals",
    route: "/meals",
    label: "Meals",
    description: "Plan and customise healthy meals",
    group: "Library",
    Icon: UtensilsCrossed,
    keywords: ["food", "recipes", "meal plan", "nutrition"],
  },
];

const ALL_GROUPS = "All";
const PIN_STORAGE_PREFIX = "blckbx-tools:pinned:";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function getFirstName(user: ReturnType<typeof useAuth>["user"]) {
  return user?.firstName || user?.email?.split("@")[0] || "there";
}

function normalisePins(value: unknown): ToolSlug[] {
  if (!Array.isArray(value)) return [];
  return value.filter((slug): slug is ToolSlug => typeof slug === "string" && isToolSlug(slug));
}

/**
 * Pins are saved to `pinned_tools` on the user's PocketBase record, so they
 * follow the user to any device. localStorage is only a cache: it renders pins
 * instantly and keeps them working if the field doesn't exist yet or the save
 * fails (private browsing, offline, no permission to update the record).
 */
function readCachedPins(userId: string | undefined): ToolSlug[] {
  try {
    const raw = window.localStorage.getItem(`${PIN_STORAGE_PREFIX}${userId ?? "anonymous"}`);
    if (!raw) return [];
    return normalisePins(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeCachedPins(userId: string | undefined, pins: ToolSlug[]) {
  try {
    window.localStorage.setItem(`${PIN_STORAGE_PREFIX}${userId ?? "anonymous"}`, JSON.stringify(pins));
  } catch {
    // Private browsing or a full quota: the PocketBase save still happens.
  }
}

export default function Home() {
  const { logout, user, hasAccess } = useAuth();
  const [, setLocation] = useLocation();
  const greeting = useMemo(() => getGreeting(), []);
  const firstName = getFirstName(user);
  const visiblePillars = useMemo(
    () => PILLARS.filter((pillar) => hasAccess(pillar.toolSlug)),
    [hasAccess]
  );

  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string>(ALL_GROUPS);
  const [pinned, setPinned] = useState<ToolSlug[]>(() => (
    // An array on the user record is authoritative, even when empty. Anything
    // else (field not added yet, or auth not resolved) falls back to the cache.
    Array.isArray(user?.pinned_tools) ? normalisePins(user.pinned_tools) : readCachedPins(user?.id)
  ));
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPinned(
      Array.isArray(user?.pinned_tools) ? normalisePins(user.pinned_tools) : readCachedPins(user?.id)
    );
  }, [user?.id, user?.pinned_tools]);

  // "/" focuses search, the way most tool launchers behave.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLogout = () => {
    logout();
    setLocation("/login", { replace: true });
  };

  const handleToolClick = (pillar: Pillar) => {
    const userId = pb.authStore.model?.id;

    if (userId) {
      void pb
        .collection("tool_usage")
        .create({
          user: userId,
          tool_slug: pillar.toolSlug,
        })
        .catch(() => {});
    }
  };

  const togglePin = (toolSlug: ToolSlug) => {
    const next = pinned.includes(toolSlug)
      ? pinned.filter((slug) => slug !== toolSlug)
      : [...pinned, toolSlug];

    setPinned(next);
    writeCachedPins(user?.id, next);

    const userId = user?.id ?? pb.authStore.model?.id;
    if (!userId) return;

    void pb
      .collection("users")
      .update(userId, { pinned_tools: next })
      .then((record) => {
        // Keep the auth store in step so useAuth sees the new pins without a reload.
        if (pb.authStore.isValid && record?.id) {
          pb.authStore.save(pb.authStore.token, record);
        }
      })
      .catch((error) => {
        console.warn(
          "Couldn't save pinned tools to PocketBase (is the pinned_tools field on the users collection?). Pins are kept in this browser only.",
          error
        );
      });
  };

  const query = search.trim().toLowerCase();
  const matchesSearch = (pillar: Pillar) => {
    if (!query) return true;
    return [pillar.label, pillar.description, pillar.group, ...(pillar.keywords ?? [])]
      .join(" ")
      .toLowerCase()
      .includes(query);
  };

  const searchResults = visiblePillars.filter(matchesSearch);
  const availableGroups = GROUPS.filter((group) => visiblePillars.some((pillar) => pillar.group === group));
  const pinnedPillars = visiblePillars.filter((pillar) => pinned.includes(pillar.toolSlug));
  const groupedSections = availableGroups
    .filter((group) => activeGroup === ALL_GROUPS || group === activeGroup)
    .map((group) => ({
      group,
      pillars: visiblePillars.filter((pillar) => pillar.group === group),
    }))
    .filter((section) => section.pillars.length > 0);

  const renderCard = (pillar: Pillar) => {
    const Icon = pillar.Icon;
    const isPinned = pinned.includes(pillar.toolSlug);
    const isExternal = isFullPageRoute(pillar.route);
    const name = pillar.label.replace(/\n/g, " ");
    const overlayProps = {
      className: "tool-card-link",
      "aria-label": `Open ${name}`,
      onClick: () => handleToolClick(pillar),
    };

    return (
      <article key={pillar.slug} className="tool-card">
        <div
          className="tool-card-photo"
          style={{ backgroundImage: `url('/images/tools/${pillar.slug}.jpg')` }}
        >
          <div className="tool-card-top">
            <span className="tool-icon">
              <Icon size={16} aria-hidden="true" />
            </span>
            <span className="tool-card-flags">
              {pillar.badge && (
                <span className={`tool-badge${pillar.badge === "Testing" ? " soft" : ""}`}>
                  {pillar.badge}
                </span>
              )}
              <button
                type="button"
                className={`pin-button${isPinned ? " on" : ""}`}
                aria-pressed={isPinned}
                aria-label={isPinned ? `Unpin ${name}` : `Pin ${name} to the top`}
                title={isPinned ? "Unpin" : "Pin to the top"}
                onClick={() => togglePin(pillar.toolSlug)}
                data-testid={`button-pin-${pillar.toolSlug}`}
              >
                <Pin size={15} aria-hidden="true" />
              </button>
            </span>
          </div>
        </div>

        <div className="tool-card-body">
          <h3 className="tool-card-name">{name}</h3>
          <p className="tool-card-desc">{pillar.description}</p>
          <div className="tool-card-foot">
            <span className="tool-card-cta">
              Open tool <ArrowRight size={13} aria-hidden="true" />
            </span>
            {isExternal && <span className="tool-card-ext">Opens new site ↗</span>}
          </div>
        </div>

        {isExternal ? (
          <a href={pillar.route} {...overlayProps} />
        ) : (
          <Link href={pillar.route} {...overlayProps} />
        )}
      </article>
    );
  };

  return (
    <div className="home-launcher-shell">
      <style>{`
        .home-launcher-shell {
          min-height: 100vh;
          background: #EDE9E3;
          color: #0A0A0A;
          font-family: Inter, system-ui, -apple-system, sans-serif;
        }

        .home-launcher-shell :focus-visible {
          outline: 2px solid #0A0A0A;
          outline-offset: 2px;
        }

        .home-launcher-shell ::selection {
          background: #0A0A0A;
          color: #FFFFFF;
        }

        .home-header {
          border-bottom: 1px solid #D4D0CB;
          padding: 20px 32px;
        }

        .home-header-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
        }

        .logo-img {
          height: 24px;
          width: auto;
          cursor: pointer;
          display: block;
          user-select: none;
          -webkit-user-drag: none;
        }

        .home-header-right {
          display: flex;
          align-items: center;
          gap: 16px;
          color: #6B6865;
          font-size: 13px;
        }

        .home-sign-out {
          background: #FFFFFF;
          border: 1px solid #D4D0CB;
          color: #0A0A0A;
          cursor: pointer;
          font-family: inherit;
          font-size: 12px;
          padding: 7px 14px;
        }

        .home-sign-out:hover { background: #F5F3F0; }

        .home-main {
          max-width: 1440px;
          margin: 0 auto;
          padding: 56px 32px 96px;
        }

        .home-top {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 32px;
          flex-wrap: wrap;
        }

        .home-title {
          font-family: Fraunces, Georgia, serif;
          font-size: 48px;
          font-weight: 400;
          letter-spacing: -0.02em;
          line-height: 1;
          margin: 0;
        }

        .home-subtitle {
          color: #6B6865;
          font-size: 14px;
          line-height: 1.5;
          margin: 10px 0 0;
        }

        .home-search {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #FFFFFF;
          border: 1px solid #D4D0CB;
          padding: 12px 14px;
          min-width: 320px;
        }

        .home-search:focus-within { border-color: #0A0A0A; }

        .home-search svg {
          width: 16px;
          height: 16px;
          stroke: #6B6865;
          stroke-width: 1.6;
          flex: none;
        }

        .home-search input {
          border: 0;
          outline: 0;
          background: transparent;
          color: #0A0A0A;
          font-family: inherit;
          font-size: 14px;
          width: 100%;
          min-width: 0;
        }

        .home-search kbd {
          border: 1px solid #D4D0CB;
          background: #F5F3F0;
          color: #6B6865;
          font-family: inherit;
          font-size: 10px;
          letter-spacing: 0.06em;
          line-height: 1;
          padding: 3px 6px;
        }

        .home-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 28px;
        }

        .home-chip {
          background: #F5F3F0;
          border: 1px solid #D4D0CB;
          color: #6B6865;
          cursor: pointer;
          font-family: inherit;
          font-size: 12px;
          padding: 7px 12px;
        }

        .home-chip:hover { border-color: #0A0A0A; color: #0A0A0A; }

        .home-chip.on {
          background: #0A0A0A;
          border-color: #0A0A0A;
          color: #FFFFFF;
        }

        .home-group { margin-top: 44px; }

        .home-group-head {
          display: flex;
          align-items: baseline;
          gap: 12px;
          margin-bottom: 14px;
        }

        .home-eyebrow {
          color: #6B6865;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.18em;
          line-height: 1;
          text-transform: uppercase;
        }

        .home-count { color: #6B6865; font-size: 12px; }

        .tool-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 8px;
        }

        .tool-card {
          position: relative;
          display: flex;
          flex-direction: column;
          min-height: 250px;
          background: #F5F3F0;
          border: 1px solid #D4D0CB;
        }

        .tool-card:hover,
        .tool-card:focus-within { border-color: #0A0A0A; }

        /* Whole card is the link; the pin button sits above it. */
        .tool-card-link {
          position: absolute;
          inset: 0;
          z-index: 1;
        }

        .tool-card-photo {
          position: relative;
          height: 130px;
          overflow: hidden;
          background: #0A0A0A center / cover no-repeat;
        }

        .tool-card-photo::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(10,10,10,0.15) 0%, rgba(10,10,10,0.55) 100%);
        }

        .tool-card-top {
          position: absolute;
          z-index: 2;
          top: 12px;
          left: 14px;
          right: 14px;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
        }

        .tool-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          flex: none;
          width: 28px;
          height: 28px;
          border: 1px solid #FFFFFF;
          background: rgba(10,10,10,0.35);
        }

        .tool-icon svg { stroke: #FFFFFF; stroke-width: 1.5; }

        .tool-card-flags {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .tool-badge {
          background: #F5F3F0;
          border: 1px solid #F5F3F0;
          color: #0A0A0A;
          font-size: 9px;
          font-weight: 600;
          letter-spacing: 0.15em;
          line-height: 1;
          padding: 4px 6px;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .tool-badge.soft {
          background: rgba(10,10,10,0.35);
          border-color: #FFFFFF;
          color: #FFFFFF;
        }

        .pin-button {
          position: relative;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          padding: 0;
          background: rgba(10,10,10,0.35);
          border: 1px solid #FFFFFF;
          color: #FFFFFF;
          cursor: pointer;
        }

        .pin-button svg { stroke: currentColor; stroke-width: 1.7; fill: none; }

        .pin-button:hover { background: rgba(10,10,10,0.7); }

        .pin-button.on {
          background: #FFFFFF;
          border-color: #FFFFFF;
          color: #0A0A0A;
        }

        /* Pinned stays an outline pin on a white square: a filled pin turns into a blob at this size. */

        .tool-card-body {
          display: flex;
          flex-direction: column;
          flex: 1;
          padding: 18px 20px 20px;
        }

        .tool-card-name {
          font-family: Fraunces, Georgia, serif;
          font-size: 26px;
          font-weight: 400;
          letter-spacing: -0.01em;
          line-height: 1.05;
          margin: 0;
        }

        .tool-card-desc {
          flex: 1;
          color: #6B6865;
          font-size: 13px;
          line-height: 1.5;
          margin: 10px 0 0;
        }

        .tool-card-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 16px;
          font-size: 12px;
        }

        .tool-card-cta {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          border-bottom: 1px solid #0A0A0A;
          font-size: 13px;
          line-height: 1.2;
          padding-bottom: 3px;
        }

        .tool-card-cta svg { stroke: #0A0A0A; stroke-width: 1.7; }

        .tool-card-ext {
          color: #6B6865;
          font-size: 11px;
          letter-spacing: 0.04em;
          white-space: nowrap;
        }

        .home-empty {
          border: 1px solid #D4D0CB;
          background: #F5F3F0;
          color: #6B6865;
          font-size: 14px;
          padding: 32px;
        }

        .home-empty p { margin: 0; }

        .home-empty button {
          margin-top: 12px;
          background: #FFFFFF;
          border: 1px solid #D4D0CB;
          color: #0A0A0A;
          cursor: pointer;
          font-family: inherit;
          font-size: 12px;
          padding: 7px 14px;
        }

        @media (max-width: 720px) {
          .home-header { padding: 16px 20px; }
          .home-header-right span { display: none; }
          .home-main { padding: 32px 20px 72px; }
          .home-top { flex-direction: column; align-items: stretch; gap: 20px; }
          .home-title { font-size: 36px; }
          .home-search { min-width: 0; width: 100%; }
          .tool-grid { grid-template-columns: 1fr; }
        }

        @media (prefers-reduced-motion: reduce) {
          .tool-card, .tool-card-photo { transition: none; }
        }
      `}</style>

      <header className="home-header">
        <div className="home-header-inner">
          <img
            src="/blckbx-logo.png"
            alt="BlckBx"
            className="logo-img"
            onClick={() => setLocation("/")}
          />
          <div className="home-header-right">
            <span>{greeting}, {firstName}</span>
            <button type="button" className="home-sign-out" onClick={handleLogout} data-testid="button-home-signout">
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="home-main">
        <div className="home-top">
          <div>
            <h1 className="home-title">Tools</h1>
            <p className="home-subtitle">Every tool and what it does, grouped by the kind of work.</p>
          </div>

          <label className="home-search">
            <Search size={16} aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tools, or what you want to do…"
              aria-label="Search tools"
              data-testid="input-home-search"
            />
            <kbd>/</kbd>
          </label>
        </div>

        {visiblePillars.length === 0 ? (
          <section className="home-group">
            <div className="home-empty">
              No tools assigned. Contact your admin to get access to the tools you need.
            </div>
          </section>
        ) : query ? (
          <section className="home-group" aria-label="Search results">
            <div className="home-group-head">
              <span className="home-eyebrow">Search results</span>
              <span className="home-count">{searchResults.length}</span>
            </div>
            {searchResults.length > 0 ? (
              <div className="tool-grid">{searchResults.map(renderCard)}</div>
            ) : (
              <div className="home-empty" role="status">
                <p>No tools match “{search.trim()}”.</p>
                <button type="button" onClick={() => setSearch("")}>Clear search</button>
              </div>
            )}
          </section>
        ) : (
          <>
            {availableGroups.length > 1 && (
              <div className="home-chips" role="group" aria-label="Filter by group">
                {[ALL_GROUPS, ...availableGroups].map((group) => (
                  <button
                    key={group}
                    type="button"
                    className={`home-chip${group === activeGroup ? " on" : ""}`}
                    aria-pressed={group === activeGroup}
                    onClick={() => setActiveGroup(group)}
                  >
                    {group}
                  </button>
                ))}
              </div>
            )}

            {pinnedPillars.length > 0 && (
              <section className="home-group" aria-labelledby="pinned-heading">
                <div className="home-group-head">
                  <span id="pinned-heading" className="home-eyebrow">Pinned</span>
                  <span className="home-count">{pinnedPillars.length}</span>
                </div>
                <div className="tool-grid">{pinnedPillars.map(renderCard)}</div>
              </section>
            )}

            {groupedSections.map((section) => (
              <section key={section.group} className="home-group" aria-label={section.group}>
                <div className="home-group-head">
                  <span className="home-eyebrow">{section.group}</span>
                  <span className="home-count">{section.pillars.length}</span>
                </div>
                <div className="tool-grid">{section.pillars.map(renderCard)}</div>
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
