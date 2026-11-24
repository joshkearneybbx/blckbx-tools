import { Switch, Route, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from "@/pages/Home";
import Dashboard from "@/pages/Dashboard";
import CreateItinerary from "@/pages/CreateItinerary";
import ViewItinerary from "@/pages/ViewItinerary";
import SectionBuilder from "@/pages/SectionBuilder";
import PreviewArrange from "@/pages/PreviewArrange";
import ListEditor from "@/pages/ListEditor";
import BigPurchases from "@/pages/BigPurchases";
import TaskGuidePage from "@/pages/task-guide/TaskGuidePage";
import Login from "@/pages/Login";
import OAuthCallback from "@/pages/OAuthCallback";
import ProtectedRoute from "@/components/ProtectedRoute";
import ToolGuard from "@/components/ToolGuard";
import { ComingSoon } from "@/components/ComingSoon";
import { useAuth } from "@/hooks/useAuth";
import TopDock from "@/components/layout/TopDock";
import MealCraftPage from "@/pages/meals/MealCraftPage";
import HouseholdWorkspacePage from "@/pages/meals/HouseholdWorkspacePage";
import { ResearchLayout } from "@/features/research/ResearchLayout";
import ResearchAddItem from "@/features/research/pages/ResearchAddItem";
import ResearchSearch from "@/features/research/pages/ResearchSearch";
import ResearchEdit from "@/features/research/pages/ResearchEdit";
import ResearchCalendar from "@/features/research/pages/ResearchCalendar";
import ClientInterests from "@/features/research/pages/ClientInterests";
import ApprovalPage from "@/features/approval/ApprovalPage";
import MarketingPage from "@/features/marketing/MarketingPage";
import ContentHubIGComposerPage from "@/features/content-hub/pages/ContentHubIGComposerPage";
import ContentHubTrendDetailPage from "@/features/content-hub/pages/ContentHubTrendDetailPage";
import ContentHubTrendsPage from "@/features/content-hub/pages/ContentHubTrendsPage";
import TravelHubPage from "@/features/travel-hub/TravelHubPage";
import LinksPage from "@/features/links/LinksPage";
import ImagesPage from "@/features/images/ImagesPage";
import ShortlistsDashboard from "@/features/shortlists/pages/ShortlistsDashboard";
import ShortlistEditor from "@/features/shortlists/pages/ShortlistEditor";
import ShortlistView from "@/features/shortlists/pages/ShortlistView";

// Create a new QueryClient instance
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PUBLIC_SHARE_ROUTE_PATTERNS = [
  /^\/shortlists\/(?!create$)[^/]+$/,
  /^\/itinerary\/(?!create$|section-builder$)[^/]+$/,
];

function isPublicShareRoute(path: string): boolean {
  return PUBLIC_SHARE_ROUTE_PATTERNS.some((pattern) => pattern.test(path));
}

function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { isAuthenticated } = useAuth();
  const hideChrome = isPublicShareRoute(location);
  const showDock = isAuthenticated && !hideChrome && location !== "/" && location !== "/login" && !location.startsWith("/oauth");

  return (
    <div className="min-h-screen">
      {showDock && <TopDock />}
      <main>{children}</main>
    </div>
  );
}

function Router() {
  return (
    <Layout>
      <Switch>
        {/* Home */}
        <Route path="/">
          {() => (
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          )}
        </Route>

        {/* Public routes */}
        <Route path="/login" component={Login} />
        <Route path="/oauth/callback" component={OAuthCallback} />

        {/* Itinerary Tool - protected routes (before :slug wildcard) */}
        <Route path="/itinerary/create">
          {() => (
            <ToolGuard slug="itinerary">
              <CreateItinerary />
            </ToolGuard>
          )}
        </Route>
        <Route path="/itinerary/section-builder">
          {() => (
            <ToolGuard slug="itinerary">
              <SectionBuilder />
            </ToolGuard>
          )}
        </Route>
        <Route path="/itinerary/preview/:id">
          {() => (
            <ToolGuard slug="itinerary">
              <PreviewArrange />
            </ToolGuard>
          )}
        </Route>
        <Route path="/itinerary/edit/:id">
          {() => (
            <ToolGuard slug="itinerary">
              <CreateItinerary />
            </ToolGuard>
          )}
        </Route>
        <Route path="/itinerary/list/:id">
          {(params) => (
            <ToolGuard slug="itinerary">
              <ListEditor projectId={params.id} />
            </ToolGuard>
          )}
        </Route>

        {/* Public itinerary view (must come after specific /itinerary/* routes) */}
        <Route path="/itinerary/:slug" component={ViewItinerary} />

        {/* Itinerary dashboard */}
        <Route path="/itinerary">
          {() => (
            <ToolGuard slug="itinerary">
              <Dashboard />
            </ToolGuard>
          )}
        </Route>

        {/* Shortlists Tool */}
        <Route path="/shortlists/create">
          {() => (
            <ToolGuard slug="shortlists">
              <ShortlistEditor mode="create" />
            </ToolGuard>
          )}
        </Route>
        <Route path="/shortlists/edit/:id">
          {(params) => (
            <ToolGuard slug="shortlists">
              <ShortlistEditor mode="edit" id={params.id} />
            </ToolGuard>
          )}
        </Route>
        <Route path="/shortlists/:slug">
          {(params) => <ShortlistView slug={params.slug} />}
        </Route>
        <Route path="/shortlists">
          {() => (
            <ToolGuard slug="shortlists">
              <ShortlistsDashboard />
            </ToolGuard>
          )}
        </Route>

        {/* Meals Tool */}
        <Route path="/meals/household/:clientId">
          {(params) => (
            <ToolGuard slug="meals">
              <HouseholdWorkspacePage clientId={params.clientId} />
            </ToolGuard>
          )}
        </Route>
        <Route path="/meals">
          {() => (
            <ToolGuard slug="meals">
              <MealCraftPage />
            </ToolGuard>
          )}
        </Route>

        {/* Big Purchases Tool */}
        <Route path="/big-purchases">
          {() => (
            <ToolGuard slug="big-purchases">
              <BigPurchases />
            </ToolGuard>
          )}
        </Route>

        {/* Task Guide Tool */}
        <Route path="/task-guide">
          {() => (
            <ToolGuard slug="task-guide">
              <TaskGuidePage />
            </ToolGuard>
          )}
        </Route>

        {/* Placeholder hubs */}
        <Route path="/foh">
          {() => (
            <ToolGuard slug="foh">
              <ComingSoon
                title="FOH Dashboard"
                description="Front of House dashboard tools will be available here."
              />
            </ToolGuard>
          )}
        </Route>
        <Route path="/approval">
          {() => (
            <ToolGuard slug="approval">
              <ApprovalPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/approval/:rest*">
          {() => (
            <ToolGuard slug="approval">
              <Redirect to="/approval" replace />
            </ToolGuard>
          )}
        </Route>
        <Route path="/research/calendar">
          {() => (
            <ToolGuard slug="research">
              <ResearchLayout>
                <ResearchCalendar />
              </ResearchLayout>
            </ToolGuard>
          )}
        </Route>
        <Route path="/research/edit">
          {() => (
            <ToolGuard slug="research">
              <ResearchLayout>
                <ResearchEdit />
              </ResearchLayout>
            </ToolGuard>
          )}
        </Route>
        <Route path="/research/add">
          {() => (
            <ToolGuard slug="research">
              <ResearchLayout>
                <ResearchAddItem />
              </ResearchLayout>
            </ToolGuard>
          )}
        </Route>
        <Route path="/research/client-interests">
          {() => (
            <ToolGuard slug="research">
              <ResearchLayout>
                <ClientInterests />
              </ResearchLayout>
            </ToolGuard>
          )}
        </Route>
        <Route path="/research/add-link">
          {() => (
            <ToolGuard slug="research">
              <Redirect to="/research" replace />
            </ToolGuard>
          )}
        </Route>
        <Route path="/research">
          {() => (
            <ToolGuard slug="research">
              <ResearchLayout>
                <ResearchSearch />
              </ResearchLayout>
            </ToolGuard>
          )}
        </Route>
        <Route path="/marketing">
          {() => (
            <ToolGuard slug="marketing">
              <MarketingPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/marketing/:section">
          {() => (
            <ToolGuard slug="marketing">
              <MarketingPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/content-hub/compose/ig/:trendId">
          {() => (
            <ToolGuard slug="content-hub">
              <ContentHubIGComposerPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/content-hub/trends/:id">
          {() => (
            <ToolGuard slug="content-hub">
              <ContentHubTrendDetailPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/content-hub/trends">
          {() => (
            <ToolGuard slug="content-hub">
              <ContentHubTrendsPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/content-hub">
          {() => (
            <ToolGuard slug="content-hub">
              <Redirect to="/content-hub/trends" replace />
            </ToolGuard>
          )}
        </Route>
        <Route path="/content-hub/:rest*">
          {() => (
            <ToolGuard slug="content-hub">
              <Redirect to="/content-hub/trends" replace />
            </ToolGuard>
          )}
        </Route>
        <Route path="/travel-hub">
          {() => (
            <ToolGuard slug="travel-hub">
              <TravelHubPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/travel-hub/:rest*">
          {() => (
            <ToolGuard slug="travel-hub">
              <Redirect to="/travel-hub" replace />
            </ToolGuard>
          )}
        </Route>
        <Route path="/links">
          {() => (
            <ToolGuard slug="links">
              <LinksPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/links/:rest*">
          {() => (
            <ToolGuard slug="links">
              <Redirect to="/links" replace />
            </ToolGuard>
          )}
        </Route>
        <Route path="/images">
          {() => (
            <ToolGuard slug="images">
              <ImagesPage />
            </ToolGuard>
          )}
        </Route>
        <Route path="/images/:rest*">
          {() => (
            <ToolGuard slug="images">
              <Redirect to="/images" replace />
            </ToolGuard>
          )}
        </Route>

        {/* Catch-all redirect to home */}
        <Route>
          {() => <Redirect to="/" replace />}
        </Route>
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
