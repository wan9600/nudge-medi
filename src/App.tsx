import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { ConfirmHost, Toaster } from './components/ui';
import Home from './pages/Home';
import Channels, { ChannelDetail } from './pages/clinic/Channels';
import FunnelPage from './pages/clinic/Funnel';
import Links from './pages/clinic/Links';
import Patients, { PatientDetail } from './pages/clinic/Patients';
import Segments from './pages/clinic/Segments';
import Revisit from './pages/clinic/Revisit';
import ImportPage from './pages/clinic/Import';
import ExperimentList from './pages/experiments/ExperimentList';
import ExperimentNew from './pages/experiments/ExperimentNew';
import ExperimentDetail from './pages/experiments/ExperimentDetail';
import Metrics from './pages/experiments/Metrics';
import Campaigns from './pages/crm/Campaigns';
import CampaignNew from './pages/crm/CampaignNew';
import CampaignDetail from './pages/crm/CampaignDetail';
import Journeys from './pages/crm/Journeys';
import JourneyEditor from './pages/crm/JourneyEditor';
import SendSettings from './pages/crm/SendSettings';
import SettingsPage from './pages/settings/Settings';

export default function App() {
  return (
    <>
      <Toaster />
      <ConfirmHost />
      <Routes>
        <Route path="/crm/campaigns/new" element={<CampaignNew key="new" />} />
        <Route path="/crm/campaigns/:id/edit" element={<CampaignNew key="edit" />} />
        <Route path="/experiments/new" element={<ExperimentNew />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="channels" element={<Channels />} />
          <Route path="channels/:id" element={<ChannelDetail />} />
          <Route path="funnel" element={<FunnelPage />} />
          <Route path="links" element={<Links />} />
          <Route path="patients" element={<Patients />} />
          <Route path="patients/:id" element={<PatientDetail />} />
          <Route path="segments" element={<Segments />} />
          <Route path="revisit" element={<Revisit />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="experiments" element={<ExperimentList />} />
          <Route path="experiments/metrics" element={<Metrics />} />
          <Route path="experiments/:id" element={<ExperimentDetail />} />
          <Route path="crm" element={<Navigate to="/crm/campaigns" replace />} />
          <Route path="crm/campaigns" element={<Campaigns />} />
          <Route path="crm/campaigns/:id" element={<CampaignDetail />} />
          <Route path="crm/journeys" element={<Journeys />} />
          <Route path="crm/journeys/:id" element={<JourneyEditor />} />
          <Route path="crm/settings" element={<SendSettings />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}
