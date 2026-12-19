import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestOnlyRoute, ProtectedRoute } from './components/RouteGuards';
import HomePage from './pages/HomePage';
import VenueDetailPage from './pages/VenueDetailPage';
import AuthPage from './pages/AuthPage';
import OtpVerificationPage from './pages/OtpVerificationPage';
import VendorVerificationPage from './pages/VendorVerificationPage';
import OwnerDashboardPage from './pages/OwnerDashboardPage';
import BookingsCalendarPage from './pages/BookingsCalendarPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

export default function App() {
  return (
    <Routes>
      {/* Public Landing / Home Page */}
      <Route path="/" element={<HomePage />} />
      <Route path="/venues/:id" element={<VenueDetailPage />} />

      {/* M1: Guest-Only Login & Registration */}
      <Route
        path="/login"
        element={
          <GuestOnlyRoute>
            <AuthPage defaultMode="login" />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnlyRoute>
            <AuthPage defaultMode="register" />
          </GuestOnlyRoute>
        }
      />
      <Route path="/verify-otp" element={<OtpVerificationPage />} />

      {/* M1: Owner-Only Vendor Verification */}
      <Route
        path="/vendor-verification"
        element={
          <ProtectedRoute allowedRoles={['Owner']}>
            <VendorVerificationPage />
          </ProtectedRoute>
        }
      />

      {/* M2: Owner-Only Multi-Hall Dashboard */}
      <Route
        path="/owner"
        element={
          <ProtectedRoute allowedRoles={['Owner']}>
            <OwnerDashboardPage />
          </ProtectedRoute>
        }
      />

      {/* M6: Authenticated Booking, Contract & Calendar Engine */}
      <Route
        path="/bookings"
        element={
          <ProtectedRoute allowedRoles={['Customer', 'Owner', 'Admin']}>
            <BookingsCalendarPage />
          </ProtectedRoute>
        }
      />

      {/* M9: Admin-Only Control Center */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
