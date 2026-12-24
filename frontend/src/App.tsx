import { LayoutDashboard, Tag, User } from "lucide-react";
import { Route, Routes } from "react-router";
import { AppShell } from "./components/AppShell";
import { RecordRoute } from "./components/RecordRoute";
import { PipelinePage } from "./crm/pipeline/PipelinePage";
import { ContactPage } from "./crm/contacts/ContactPage";
import { ContactsPage } from "./crm/contacts/ContactsPage";
import { DashboardPage } from "./crm/dashboard/DashboardPage";
import { DealPage } from "./crm/deals/DealPage";
import { DealsPage } from "./crm/deals/DealsPage";
import { OrganizationPage } from "./crm/organizations/OrganizationPage";
import { OrganizationsPage } from "./crm/organizations/OrganizationsPage";
import { RecordSearch } from "./crm/search/RecordSearch";
import { Placeholder } from "./pages/Placeholder";
import { OrganizationIcon, PipelineIcon } from "./navIcons";

// Each section adds one line here and one route below.
const sections = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/pipeline", label: "Pipeline", icon: PipelineIcon },
  { path: "/deals", label: "Deals", icon: Tag },
  { path: "/contacts", label: "Contacts", icon: User },
  { path: "/organizations", label: "Organizations", icon: OrganizationIcon },
];

export function App() {
  return (
    <AppShell items={sections} search={<RecordSearch />}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/pipeline" element={<PipelinePage />} />
        <Route path="/deals" element={<DealsPage />} />
        <Route
          path="/deals/:id"
          element={
            <RecordRoute>
              <DealPage />
            </RecordRoute>
          }
        />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route
          path="/contacts/:id"
          element={
            <RecordRoute>
              <ContactPage />
            </RecordRoute>
          }
        />
        <Route path="/organizations" element={<OrganizationsPage />} />
        <Route
          path="/organizations/:id"
          element={
            <RecordRoute>
              <OrganizationPage />
            </RecordRoute>
          }
        />
        <Route path="*" element={<Placeholder title="Page not found" />} />
      </Routes>
    </AppShell>
  );
}
