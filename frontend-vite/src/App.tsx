import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from '@/lib/auth';
import LoginPage from '@/pages/Login';
import DashboardLayout from '@/pages/DashboardLayout';
import DashboardPage from '@/pages/Dashboard';
import PekerjaanPage from '@/pages/Pekerjaan';
import KeuanganPage from '@/pages/Keuangan';
import SdmPage from '@/pages/Sdm';
import InventarisPage from '@/pages/Inventaris';
import DokumenPage from '@/pages/Dokumen';
import KlienPage from '@/pages/Klien';

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/pekerjaan" element={<PekerjaanPage />} />
          <Route path="/keuangan" element={<KeuanganPage />} />
          <Route path="/sdm" element={<SdmPage />} />
          <Route path="/inventaris" element={<InventarisPage />} />
          <Route path="/dokumen" element={<DokumenPage />} />
          <Route path="/klien" element={<KlienPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

export default App;
