import { AppRoutes } from '../routes/AppRoutes.jsx';
import { AuthProvider } from '../features/auth/AuthContext.jsx';
import { useLocale } from '../lib/locale.js';
import { ScrollToTop } from '../lib/ScrollToTop.jsx';

export default function App() {
  const { locale } = useLocale();

  return (
    <div className="app-root" data-locale={locale}>
      <ScrollToTop />
      <AuthProvider>
        <AppRoutes locale={locale} />
      </AuthProvider>
    </div>
  );
}
