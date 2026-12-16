# GeoTwin 3DG — Agent Handoff & Context Guide

> **Mục đích file này**: Cung cấp đầy đủ ngữ cảnh kỹ thuật để bất kỳ AI Agent hoặc lập trình viên nào có thể tiếp tục phát triển dự án **GeoTwin 3DG** (bản clone & nâng cấp production-grade của `3dg.vn` và `admin.3dg.vn`) mà không cần đọc lại lịch sử hội thoại cũ.

---

## 1. Thông tin chung & Repository
- **Workspace local**: `C:\Users\ADMIN\.gemini\antigravity\scratch\geotwin-3dg`
- **GitHub Repository**: `https://github.com/NHBut/webgis.git` (nhánh `main`)
- **Tech Stack**:
  - **Frontend**: React 18 + TypeScript + Vite 6 + Ant Design 5 (`#d9232e` theme) + Leaflet + CesiumJS + Proj4js (VN-2000 `EPSG:3405`) + Turf.js + `socket.io-client` + `xlsx` + `qrcode.react`
  - **Backend**: Node.js 22 + Express + TypeScript + PostgreSQL 17 (`pg` Pool) + Socket.IO + JWT + Multer + `xlsx` + `svg-captcha`
  - **Infrastructure**: Docker Compose (3 containers: `geotwin-3dg-postgres`, `geotwin-3dg-backend`, `geotwin-3dg-frontend` Nginx reverse proxy)

---

## 2. Cách chạy & Build (Docker)
Chạy tại thư mục gốc `C:\Users\ADMIN\.gemini\antigravity\scratch\geotwin-3dg`:

```powershell
# Khởi động toàn bộ hệ thống (PostgreSQL 17 + Backend + Frontend Nginx)
docker compose up -d

# Rebuild sau khi sửa code
docker compose up -d --build backend frontend

# Kiểm tra trạng thái & health
docker ps
Invoke-RestMethod http://localhost:8080/api/health
```

- **Local URL**:
  - Client Portal: `http://localhost:8080`
  - Admin Portal: `http://localhost:8080/admin/users`
  - Backend API: `http://localhost:8080/api/v1/*` (proxy qua Nginx → `backend:4000`)
  - WebSocket: `http://localhost:8080/socket.io/` (proxy qua Nginx với `Upgrade` / `Connection: upgrade`)
- **Cloudflare Quick Tunnel** (tùy chọn public tạm):
  ```powershell
  docker run --rm --name geotwin-3dg-tunnel cloudflare/cloudflared:latest tunnel --url http://host.docker.internal:8080
  ```

---

## 3. Database PostgreSQL 17 (`geodev3`)
- **Container**: `geotwin-3dg-postgres` (`postgres:17-alpine`, port `5432`, user `postgres`, db `geodev3`)
- **Nguồn dữ liệu thật**: Đã import 100% file dump `D:\Dowload\geodev3_2026-12-10.sql` (1.73 GB).
- **LƯU Ý QUAN TRỌNG VỀ SCHEMA**: Tất cả tên bảng và tên cột trong `public` đều là **PascalCase có ngoặc kép** (ví dụ `"gis_System_User"`, `"LoginName"`, `"ProjectId"`). Luôn dùng parameterized queries (`$1, $2, ...`).
- **Các bảng chính**:
  - Người dùng & Phân quyền: `"gis_System_User"` (867 users), `"ssc_Role"` (3 roles), `"gis_Right"`, `"gis_RightMapRole"`, `"gis_Project_Permission"`
  - Dự án & Tài nguyên: `"gis_Project"` (595 projects), `"gis_Resource"`, `"gis_ResourceGroup"`, `"gis_ResourceUploadJob"` (659 jobs)
  - Bản vẽ & Quy chủ: `"gis_DrawingFeature"`, `"gis_TopoDrawingObject"`
  - Điều hướng, Nhật ký, Danh mục, Cấu hình: `"bsd_Navigation"`, `"bsd_Navigation_Map_Role"`, `"gis_LogAuditResource"` (58,794 rows), `"sm_CodeType"` (16), `"sm_CodeType_Item"`, `"gis_System_Log"` (14,701 rows), `"bsd_Parameter"`, `"bsd_Key_Value"`
- **Tài khoản đăng nhập**:
  - `SUPER_ADMIN`: `admin` / `LxpQ2rEKmu4UMN8hng` (hoặc `truongnd` / `12345@`)
  - `CUSTOMER_ADMIN`: `vdcdninhbinh` / `123456`

---

## 4. Cấu trúc mã nguồn chính

### Backend (`backend/src/`)
- `main.ts`: Entrypoint Express + HTTP Server + gắn `initRealtimeHub(server)`, `apiRouter` (`/api/v1`), `adminRouter` (`/api/v1/admin`).
- `infrastructure/pgPool.ts`: Kết nối PostgreSQL Pool + health check.
- `infrastructure/pgMappers.ts`: Chuyển đổi dữ liệu giữa PostgreSQL PascalCase (`geodev3`) và domain entities (ưu tiên `Properties` JSON cho Quy chủ đất 9 tab).
- `infrastructure/realtimeHub.ts`: Socket.IO hub có xác thực JWT (`io.use`), phòng theo dự án (`project:<id>`), presence, con trỏ chuột throttled 60ms, soft-lock (`lock:acquire` / `lock:release` / `lock:denied`) và helper `isFeatureLockedByOther` / `releaseFeatureLock`.
- `presentation/routes/apiRouter.ts`: Toàn bộ API Client (Auth + CAPTCHA, Projects, 2D/3D/Pointcloud layers, CAD Features CRUD có kiểm tra HTTP `423 Locked`, Parcel Owners 9 tab + Excel Import/Export + Upload ảnh, Public Share `/share/:token`, Mobile QR Sign `/public/sign-boundary/:ownerId`).
- `presentation/routes/adminRouter.ts`: Toàn bộ API Admin bảo vệ bởi `requireAuth` + `requireAdmin` (12 phân hệ: Users, Projects + 6 tab Detail + Multer Upload tài nguyên thật, Permissions, Navigation, Audit Logs, Catalogs, Zalo OA, System Logs, Settings, Upload Jobs).

### Frontend (`frontend/src/`)
- `App.tsx`: Routing toàn bộ Client (`/vi/*`), Admin (`/admin/*`), Public Share (`/share/:token`), Ký giáp ranh QR (`/sign-boundary/:ownerId`).
- `features/portal/PortalHubPage.tsx`: Trang chủ Portal Hub với **8 phân hệ không gian** (`Trắc địa số`, `Timelapse`, `Sa bàn ảo`, `Quản lý đô thị`, `Sinh khối rừng`, `Bản đồ địa hình`, `Bản đồ xã phường`, `Đánh số nhà`) + thẻ Admin.
- `features/projects/GeodeticProjectsPage.tsx`: Danh sách dự án với Sidebar icon 9 mục, lọc `Tất cả / 2D / 3D / Pointcloud / VR360` và badge nhảy nhanh `2D / 3D / PC / VR`.
- `features/viewer2d/Tiles2DView.tsx` & `features/cad-editor/CadastralEditorOverlay.tsx`: Bản đồ 2D Tiles + CAD 63 lớp (lọc nhanh, khóa lớp `lockedLayerIds`, bắt dính đỉnh `snapVertex`, đổi lớp `layerId`, thanh nổi Hoàn thành/Lùi 1 điểm/Hủy vẽ, so sánh trượt, VR 360°, Real-time cursors & soft-lock).
- `features/viewer3d/Mesh3DView.tsx` & `PointcloudView.tsx`: Cesium 3D Mesh (đo 3D có hoàn tác, ngập lụt 60fps bằng `CallbackProperty` + KML) & Pointcloud (EDL, `pointSize`, 5 chế độ màu, lọc dải độ cao, nhập Excel, 4 preset camera).
- `features/parcel-owner/`: `ParcelOwnerView.tsx`, `ParcelOwnerModal.tsx` (9 tab + QR + Copy link ký + Upload Tab 9), `BoundarySignPage.tsx` (Canvas ký tay trên mobile có khóa sau khi ký + nút Ký lại).
- `features/admin/`: `AdminLayout.tsx`, `adminApi.ts` và 12 trang trong `pages/` (Users, Projects + 6 tab Detail, Permissions, Navigation, AuditLogs, Catalogs, ZaloOA, CoordinateConverter, UploadTracker, FormatConverter, SystemLogs, SystemSettings).

---

## 5. Trạng thái kiểm thử đã PASS
- **TypeScript**: `npx tsc --noEmit` đạt `0` lỗi ở cả `backend/` và `frontend/`.
- **API-to-DB**: 15/15 Admin & Project endpoints đã test live trả `200 OK` trên `geodev3`.
- **QA Gate**: Toàn bộ 5 module cốt lõi (CAD 63 lớp, Real-time Socket.IO + Soft-lock, Admin Portal, 3D Mesh & Pointcloud, Quy chủ đất 9 tab + QR) + kiểm thử trình duyệt E2E đều đạt `0` console errors, `0` failed 4xx/5xx requests.

---

## 6. Các việc có thể làm tiếp (Backlog ưu tiên)
1. **Bảo mật Production**:
   - Chuyển lưu mật khẩu mới từ SHA-256 sang `bcrypt`/`scrypt` và ngừng ghi `PltPwd`.
   - Gắn domain cố định (Cloudflare Named Tunnel / VPS Nginx + SSL) thay vì Quick Tunnel.
2. **Xử lý GIS Server-side**:
   - Tích hợp worker (GDAL / PDAL / 3D Tiles converter) xử lý file `.tif` / `.las` / `.zip` thật khi upload trong `POST /admin/projects/:id/resources/upload`.
   - Tích hợp Zalo OA Webhook/ZNS thật (cần OA Access Token).
3. **Tối ưu hiệu năng Frontend**:
   - Cấu hình `build.rollupOptions.output.manualChunks` trong `frontend/vite.config.ts` để tách Ant Design, Leaflet, Turf, XLSX thành các chunk nhỏ hơn (giảm thời gian tải lần đầu).
4. **Tính năng mở rộng**:
   - Xây dựng giao diện chuyên biệt cho 7 phân hệ không gian còn lại (`Timelapse`, `Sa bàn ảo`, `Quản lý đô thị`, `Sinh khối rừng`, `Bản đồ địa hình`, `Bản đồ xã phường`, `Đánh số nhà`).
   - Bulk Delete có kiểm tra soft-lock + phát sự kiện Socket.IO reset.

---

## 7. Quy ước làm việc cho Agent tiếp theo
- Luôn chạy `npx tsc --noEmit` ở `backend/` và `frontend/` trước khi build Docker.
- Giữ chuẩn Clean Architecture, strict TypeScript, và parameterized SQL (`$1, $2...`).
- Tránh sửa trực tiếp schema database `geodev3` nếu không cần thiết (ưu tiên đọc/ghi đúng cột hiện có).
- Khi làm từng module mới, nên chạy **QA Gate** kiểm tra chéo API contract & edge cases trước khi chuyển sang module tiếp theo.
