/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { NetworkGraphPage } from './pages/NetworkGraphPage';
import { InfluencersPage } from './pages/InfluencersPage';
import { PatternsPage } from './pages/PatternsPage';
import { EntityExtractionPage } from './pages/EntityExtractionPage';
import { CriminalProfilePage, CriminalsListPage } from './pages/CriminalsPage';
import { VictimsPage } from './pages/VictimsPage';
import { CasesPage } from './pages/CasesPage';
import { OfficersPage } from './pages/OfficersPage';
import { CdrPage, FinancialPage, MapHotspotsPage, TimelinePage } from './pages/DomainAnalyticsPages';
import {
  AlertsCenterPage,
  DataSourcesPage,
  ReportsPage,
  SearchPage,
} from './pages/IngestionReportsSearchPages';
import {
  AdminPage,
  HelpDocsPage,
  NotFoundPage,
  PrivacyEthicsPage,
  ProfileSettingsPage,
} from './pages/AdminGovernancePages';

function ProtectedRoutes() {
  const { token } = useAuth();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <Layout />;
}

function AppRoutes() {
  const { token } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route element={<ProtectedRoutes />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/alerts" element={<AlertsCenterPage />} />
        <Route path="/graph" element={<NetworkGraphPage />} />
        <Route path="/influencers" element={<InfluencersPage />} />
        <Route path="/patterns" element={<PatternsPage />} />
        <Route path="/nlp-studio" element={<EntityExtractionPage />} />
        <Route path="/criminals" element={<CriminalsListPage />} />
        <Route path="/criminals/:id" element={<CriminalProfilePage />} />
        <Route path="/victims" element={<VictimsPage />} />
        <Route path="/cases" element={<CasesPage />} />
        <Route path="/officers" element={<OfficersPage />} />
        <Route path="/map" element={<MapHotspotsPage />} />
        <Route path="/timeline" element={<TimelinePage />} />
        <Route path="/financial" element={<FinancialPage />} />
        <Route path="/cdr" element={<CdrPage />} />
        <Route path="/sources" element={<DataSourcesPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/profile" element={<ProfileSettingsPage />} />
        <Route path="/privacy" element={<PrivacyEthicsPage />} />
        <Route path="/help" element={<HelpDocsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
