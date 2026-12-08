import { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LeaderGuard from './components/LeaderGuard';
import TreasurerGuard from './components/TreasurerGuard';
import ScrollManager from './components/ScrollManager';
import LoadingScreen from './components/LoadingScreen';
import InstallPrompt from './components/InstallPrompt';
import lazyPage from './lib/lazyPage';
// The landing page stays in the main bundle so first-time visitors see it instantly.
import Home from './pages/Home';

// Everything else is split into on-demand chunks (with the Firebase SDK in its own chunks).
const Login = lazyPage(() => import('./pages/Login'));
const Registration = lazyPage(() => import('./pages/Registration'));
const Dashboard = lazyPage(() => import('./pages/Dashboard'));
const Overview = lazyPage(() => import('./pages/portal/Overview'));
const MemberAnnouncements = lazyPage(() => import('./pages/portal/MemberAnnouncements'));
const MyProfile = lazyPage(() => import('./pages/portal/MyProfile'));
const FlockDirectory = lazyPage(() => import('./pages/portal/FlockDirectory'));
const OurLeaders = lazyPage(() => import('./pages/portal/OurLeaders'));
const WorshipRoster = lazyPage(() => import('./pages/portal/WorshipRoster'));
const WorshipScheduler = lazyPage(() => import('./pages/leader/WorshipScheduler'));
const MyGiving = lazyPage(() => import('./pages/portal/MyGiving'));
const TreasuryManager = lazyPage(() => import('./pages/leader/TreasuryManager'));
const CommandCenter = lazyPage(() => import('./pages/leader/CommandCenter'));
const AnnouncementPublisher = lazyPage(() => import('./pages/leader/AnnouncementPublisher'));

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollManager />
        <InstallPrompt />
        <Suspense fallback={<LoadingScreen label="Loading..." />}>
          <Routes>
            {/* Public website (surfing mode) */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Registration />} />

            {/* Internal portal — any signed-in account with a profile */}
            <Route element={<ProtectedRoute />}>
              <Route element={<Dashboard />}>
                {/* Phase 3: Member workspace */}
                <Route path="/dashboard" element={<Overview />} />
                <Route path="/dashboard/announcements" element={<MemberAnnouncements />} />
                <Route path="/dashboard/directory" element={<FlockDirectory />} />
                <Route path="/dashboard/leaders" element={<OurLeaders />} />
                <Route path="/dashboard/roster" element={<WorshipRoster />} />
                <Route path="/dashboard/giving" element={<MyGiving />} />
                <Route path="/dashboard/profile" element={<MyProfile />} />

                {/* Phase 4: Leadership command center */}
                <Route element={<LeaderGuard />}>
                  <Route path="/leader" element={<CommandCenter />} />
                  <Route path="/leader/publish" element={<AnnouncementPublisher />} />
                  <Route path="/leader/publish/:announcementId" element={<AnnouncementPublisher />} />
                  <Route path="/dashboard/schedule-worship" element={<WorshipScheduler />} />
                </Route>

                {/* Treasurer only: tithe & offering records are private to this role. */}
                <Route element={<TreasurerGuard />}>
                  <Route path="/leader/treasury" element={<TreasuryManager />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
