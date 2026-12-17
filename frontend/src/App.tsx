import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { LoginPage } from './features/auth/LoginPage';
import { PortalHubPage } from './features/portal/PortalHubPage';
import { GeodeticProjectsPage } from './features/projects/GeodeticProjectsPage';
import { ProjectWorkspaceLayout } from './features/projects/ProjectWorkspaceLayout';
import { Tiles2DView } from './features/viewer2d/Tiles2DView';
import { Mesh3DView } from './features/viewer3d/Mesh3DView';
import { PointcloudView } from './features/viewer3d/PointcloudView';
import { ParcelOwnerView } from './features/parcel-owner/ParcelOwnerView';
import { BoundarySignPage } from './features/parcel-owner/BoundarySignPage';
import { PublicSharePage } from './features/share/PublicSharePage';
import { AdminLayout } from './features/admin/AdminLayout';
import { UsersAdminPage } from './features/admin/pages/UsersAdminPage';
import { ProjectsAdminPage } from './features/admin/pages/ProjectsAdminPage';
import { PermissionsAdminPage } from './features/admin/pages/PermissionsAdminPage';
import { NavigationAdminPage } from './features/admin/pages/NavigationAdminPage';
import { AuditLogsAdminPage } from './features/admin/pages/AuditLogsAdminPage';
import { CatalogsAdminPage } from './features/admin/pages/CatalogsAdminPage';
import { ZaloOaAdminPage } from './features/admin/pages/ZaloOaAdminPage';
import { SystemLogsAdminPage } from './features/admin/pages/SystemLogsAdminPage';
import { SystemSettingsAdminPage } from './features/admin/pages/SystemSettingsAdminPage';
import { CoordinateConverterPage } from './features/admin/pages/CoordinateConverterPage';
import { UploadTrackerPage } from './features/admin/pages/UploadTrackerPage';
import { FormatConverterPage } from './features/admin/pages/FormatConverterPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAuth();
  if (!token) return <Navigate to="/vi/auth/login" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#d9232e',
          colorBgLayout: '#f8fafc',
          borderRadius: 10,
          fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        },
      }}
    >
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/vi/auth/login" element={<LoginPage />} />
            <Route path="/share/:token" element={<PublicSharePage />} />
            <Route path="/sign-boundary/:ownerId" element={<BoundarySignPage />} />
            <Route
              path="/vi"
              element={
                <ProtectedRoute>
                  <PortalHubPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vi/geodetic"
              element={
                <ProtectedRoute>
                  <GeodeticProjectsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vi/geodetic/projects/:projectId"
              element={
                <ProtectedRoute>
                  <ProjectWorkspaceLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="tiles" replace />} />
              <Route path="tiles" element={<Tiles2DView />} />
              <Route path="3d-mesh" element={<Mesh3DView />} />
              <Route path="pointcloud" element={<PointcloudView />} />
              <Route path="parcel-owner" element={<ParcelOwnerView />} />
            </Route>
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/admin/users" replace />} />
              <Route path="users" element={<UsersAdminPage />} />
              <Route path="projects" element={<ProjectsAdminPage />} />
              <Route path="permissions" element={<PermissionsAdminPage />} />
              <Route path="navigation" element={<NavigationAdminPage />} />
              <Route path="audit-logs" element={<AuditLogsAdminPage />} />
              <Route path="catalogs" element={<CatalogsAdminPage />} />
              <Route path="zalo-oa" element={<ZaloOaAdminPage />} />
              <Route path="system-logs" element={<SystemLogsAdminPage />} />
              <Route path="settings" element={<SystemSettingsAdminPage />} />
              <Route path="coordinate-converter" element={<CoordinateConverterPage />} />
              <Route path="upload-tracker" element={<UploadTrackerPage />} />
              <Route path="format-converter" element={<FormatConverterPage />} />
              <Route path="*" element={<Navigate to="/admin/users" replace />} />
            </Route>
            <Route path="*" element={<Navigate to="/vi" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ConfigProvider>
  );
};

export default App;
