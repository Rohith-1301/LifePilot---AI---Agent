import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { OnboardingModal } from './components/OnboardingModal';
import { OverviewPage } from './pages/OverviewPage';
import { AssistantPage } from './pages/AssistantPage';
import { TasksPage } from './pages/TasksPage';
import { BillsPage } from './pages/BillsPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { RenewalsPage } from './pages/RenewalsPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { BookingsPage } from './pages/BookingsPage';
import { TravelPage } from './pages/TravelPage';
import { GroceriesPage } from './pages/GroceriesPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/bills" element={<BillsPage />} />
            <Route path="/subscriptions" element={<SubscriptionsPage />} />
            <Route path="/renewals" element={<RenewalsPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/travel" element={<TravelPage />} />
            <Route path="/groceries" element={<GroceriesPage />} />
            <Route path="/approvals" element={<ApprovalsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
        <OnboardingModal />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
