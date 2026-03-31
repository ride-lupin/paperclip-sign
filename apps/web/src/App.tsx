import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { MainLayout } from '@/components/layout/MainLayout';
import { SigningLayout } from '@/components/layout/SigningLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ContractEditorPage } from '@/pages/ContractEditorPage';
import { ContractDetailPage } from '@/pages/ContractDetailPage';
import { SigningPage } from '@/pages/SigningPage';
import { SigningCompletePage } from '@/pages/SigningCompletePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Root redirect */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Auth routes (redirect to dashboard if already logged in) */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/contracts/new" element={<ContractEditorPage />} />
              <Route path="/contracts/:id/edit" element={<ContractEditorPage />} />
              <Route path="/contracts/:id" element={<ContractDetailPage />} />
            </Route>
          </Route>

          {/* Public signing routes */}
          <Route element={<SigningLayout />}>
            <Route path="/sign/:token" element={<SigningPage />} />
            <Route path="/sign/:token/complete" element={<SigningCompletePage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
