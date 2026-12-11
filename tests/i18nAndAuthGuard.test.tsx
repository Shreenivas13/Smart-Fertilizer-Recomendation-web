import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '../src/i18n';
import { ToastProvider } from '../src/contexts/ToastContext';
import { AuthProvider } from '../src/contexts/AuthContext';
import { LandingPage } from '../src/pages/LandingPage';
import { ProtectedRoute } from '../src/components/ProtectedRoute';

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>,
  );
}

describe('Multilingual UI & Route Authentication Guards', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders exact hero heading without Demo Mode buttons and switches between English, Marathi, and Hindi', () => {
    renderWithProviders(<LandingPage />);

    expect(
      screen.getByText('Smart Fertilizer Recommendations for Healthier Soil and Better Farming.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Demo Mode/i)).not.toBeInTheDocument();

    const selectors = screen.getAllByLabelText('Language Selector');
    fireEvent.change(selectors[0], { target: { value: 'mr' } });
    expect(
      screen.getByText('निरोगी माती आणि उत्तम शेतीसाठी स्मार्ट खत शिफारसी.'),
    ).toBeInTheDocument();

    fireEvent.change(selectors[0], { target: { value: 'hi' } });
    expect(
      screen.getByText('स्वस्थ मिट्टी और बेहतर खेती के लिए स्मार्ट उर्वरक सिफारिशें।'),
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated users away from farmer protected routes', async () => {
    render(
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={['/dashboard']}>
              <Routes>
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <div>Farmer Dashboard Content</div>
                    </ProtectedRoute>
                  }
                />
                <Route path="/login" element={<div>Farmer Login Redirected</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>,
    );
    expect(await screen.findByText('Farmer Login Redirected')).toBeInTheDocument();
    expect(screen.queryByText('Farmer Dashboard Content')).not.toBeInTheDocument();
  });

  it('prevents unauthenticated or non-admin users from rendering admin route', async () => {
    render(
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={['/admin']}>
              <Routes>
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <div>Secret Admin Console</div>
                    </ProtectedRoute>
                  }
                />
                <Route path="/admin-login" element={<div>Admin Login Redirected</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>,
    );
    expect(await screen.findByText('Admin Login Redirected')).toBeInTheDocument();
    expect(screen.queryByText('Secret Admin Console')).not.toBeInTheDocument();
  });
});
