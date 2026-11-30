import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import LoginPage from './pages/LoginPage';
import InquiryListPage from './pages/InquiryListPage';
import CreateInquiryPage from './pages/CreateInquiryPage';
import InquiryDetailPage from './pages/InquiryDetailPage';
import Layout from './components/Layout';

// Check whether the user is logged in before showing a protected page
function RequireLogin({ children }) {
  const { user, loading } = useAuth();

  // Show a loading message while checking the user's login status
  if (loading) return <p className="center-msg">Loading…</p>;

  // If the user is logged in, show the page
  // Otherwise, redirect them to the login page
  return user ? children : <Navigate to="/login" replace />;
}

// Main component that controls the application's pages and navigation
export default function App() {
  return (
    // Makes authentication information available to the whole application
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Login page - users can access this without logging in */}
          <Route path="/login" element={<LoginPage />} />

          {/* These pages can only be accessed by logged-in users */}
          <Route element={<RequireLogin><Layout /></RequireLogin>}>
            <Route path="/" element={<InquiryListPage />} />
            <Route path="/inquiries/new" element={<CreateInquiryPage />} />
            <Route path="/inquiries/:id" element={<InquiryDetailPage />} />
          </Route>

          {/* Redirect users to the home page if they visit an unknown URL */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}