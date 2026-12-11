import { Routes, Route } from 'react-router-dom';

function Placeholder({ label }: { label: string }) {
  return <div className="p-10 text-sm text-slate-500">TODO: {label}</div>;
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Placeholder label="login" />} />
      <Route path="/" element={<Placeholder label="dashboard" />} />
    </Routes>
  );
}

export default App;
