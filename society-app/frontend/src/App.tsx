import React from 'react';
import { SocietyProvider, useSociety } from './context/SocietyContext';
import { LoginScreen } from './screens/LoginScreen';
import { ResetPasswordScreen } from './screens/ResetPasswordScreen';
import { MemberPortal } from './screens/MemberPortal';
import { SocietyAdminDashboard } from './screens/SocietyAdminDashboard';
import { SuperAdminPortal } from './screens/SuperAdminPortal';

const AppRouter: React.FC = () => {
  const { isAuthenticated, currentRole, authLoading } = useSociety();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center font-body text-light-on-surface-variant">
        Loading…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  if (currentRole === 'Member') {
    return <MemberPortal />;
  }

  if (currentRole === 'Super Admin') {
    return <SuperAdminPortal />;
  }

  return <SocietyAdminDashboard />;
};

export default function App() {
  const [resetToken, setResetToken] = React.useState<string | null>(
    () => new URLSearchParams(window.location.search).get('reset'),
  );

  if (resetToken) {
    return (
      <ResetPasswordScreen
        token={resetToken}
        onDone={() => {
          window.history.replaceState({}, '', '/');
          setResetToken(null);
        }}
      />
    );
  }

  return (
    <SocietyProvider>
      <AppRouter />
    </SocietyProvider>
  );
}
