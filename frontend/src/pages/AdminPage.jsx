import { LoadingScreen } from '../components/LoadingScreen.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { useAdmin } from '../features/admin/hooks/useAdmin.js';
import { AdminLogin } from '../features/admin/components/AdminLogin.jsx';
import { AdminDashboard } from '../features/admin/components/AdminDashboard.jsx';

/**
 * Puerta de entrada del panel: login, carga, error recuperable o dashboard.
 */
export default function AdminPage() {
  const admin = useAdmin();

  if (admin.status === 'checking') {
    return <LoadingScreen label="Verificando acceso de anfitrión…" />;
  }

  if (admin.status === 'error' && !admin.data) {
    return (
      <ErrorState
        title="No pudimos abrir el panel"
        message={admin.loadError?.message || 'Revisa la conexión con el servidor e inténtalo otra vez.'}
        onRetry={admin.retryBoot}
      >
        <button type="button" onClick={admin.logout} className="btn-ghost w-full">
          Usar otra clave de anfitrión
        </button>
      </ErrorState>
    );
  }

  if (admin.status !== 'ready' || !admin.data) {
    return (
      <AdminLogin
        onLogin={admin.login}
        submitting={admin.busy === 'login'}
        error={admin.loginError}
      />
    );
  }

  return <AdminDashboard admin={admin} />;
}
