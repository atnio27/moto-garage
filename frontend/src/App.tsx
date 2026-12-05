import { Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "./components/AppLayout";
import { ProtectedRoute, PublicOnlyRoute } from "./components/RouteGuards";
import { ComingSoonPage } from "./pages/ComingSoonPage";
import { GaragePage } from "./pages/GaragePage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { MotorcycleDetailPage } from "./pages/MotorcycleDetailPage";
import { MotorcycleFormPage } from "./pages/MotorcycleFormPage";
import { RegisterPage } from "./pages/RegisterPage";

export function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/garage" element={<GaragePage />} />
          <Route path="/garage/new" element={<MotorcycleFormPage />} />
          <Route path="/garage/:id" element={<MotorcycleDetailPage />} />
          <Route path="/garage/:id/edit" element={<MotorcycleFormPage />} />
          <Route
            path="/alerts"
            element={<ComingSoonPage section="alerts" />}
          />
          <Route
            path="/assistant"
            element={<ComingSoonPage section="assistant" />}
          />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
