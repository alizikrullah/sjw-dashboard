import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from '@/lib/auth';
import LoginPage from '@/pages/Login';
import DashboardLayout from '@/pages/DashboardLayout';
import DashboardPage from '@/pages/Dashboard';
import PekerjaanPage from '@/pages/Pekerjaan';
import WorkOrderDetailPage from '@/pages/WorkOrderDetail';
import KeuanganPage from '@/pages/Keuangan';
import SdmPage from '@/pages/Sdm';
import InventarisPage from '@/pages/Inventaris';
import DokumenPage from '@/pages/Dokumen';
import KlienPage from '@/pages/Klien';
import PengaturanPage from '@/pages/Pengaturan';
import AbsenSayaPage from '@/pages/AbsenSaya';

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/pekerjaan" element={<PekerjaanPage />} />
          <Route path="/pekerjaan/:id" element={<WorkOrderDetailPage />} />
          <Route path="/keuangan" element={<KeuanganPage />} />
          <Route path="/sdm" element={<SdmPage />} />
          <Route path="/inventaris" element={<InventarisPage />} />
          <Route path="/dokumen" element={<DokumenPage />} />
          <Route path="/klien" element={<KlienPage />} />
          <Route path="/pengaturan" element={<PengaturanPage />} />
          <Route path="/absen-saya" element={<AbsenSayaPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

export default App;
