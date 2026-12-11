import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './i18n';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { FarmsPage } from './pages/FarmsPage';
import { SoilAnalysisPage } from './pages/SoilAnalysisPage';
import { RecommendationResultPage } from './pages/RecommendationResultPage';
import { HistoryPage } from './pages/HistoryPage';
import { LabUploadPage } from './pages/LabUploadPage';
import { FertilizerLibraryPage } from './pages/FertilizerLibraryPage';
import { SoilHealthGuidancePage } from './pages/SoilHealthGuidancePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/admin-login" element={<AdminLoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/fertilizers" element={<FertilizerLibraryPage />} />
              <Route path="/soil-guidance" element={<SoilHealthGuidancePage />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/farms"
                element={
                  <ProtectedRoute>
                    <FarmsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/soil-analysis"
                element={
                  <ProtectedRoute>
                    <SoilAnalysisPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recommendations/:id"
                element={
                  <ProtectedRoute>
                    <RecommendationResultPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <HistoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/upload-report"
                element={
                  <ProtectedRoute>
                    <LabUploadPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}

export default App;
