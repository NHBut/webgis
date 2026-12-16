import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Button, Input, List, Popconfirm, Segmented, Space, Tag, Tooltip, Typography, Upload, message } from 'antd';
import type { UploadProps } from 'antd';
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusCircleOutlined,
  SearchOutlined,
  TeamOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../core/api/client';
import type { ParcelOwner } from '../../core/types';
import { wgs84ToVn2000 } from '../../core/utils/vn2000';
import type { WorkspaceOutletContext } from '../projects/ProjectWorkspaceLayout';
import { ParcelOwnerModal } from './ParcelOwnerModal';

const { Text } = Typography;

export const ParcelOwnerView: React.FC = () => {
  const { project, camera } = useOutletContext<WorkspaceOutletContext>();
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const markerGroupRef = useRef<L.LayerGroup | null>(null);

  const [owners, setOwners] = useState<ParcelOwner[]>([]);
  const [search, setSearch] = useState('');
  const [signingFilter, setSigningFilter] = useState<'all' | 'signed' | 'unsigned'>('all');
  const [loadingList, setLoadingList] = useState(false);
  const [addingMode, setAddingMode] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ParcelOwner | null>(null);
  const [cursorVn, setCursorVn] = useState(() => wgs84ToVn2000(camera.lng, camera.lat));

  const fetchOwners = async (searchOverride?: string) => {
    setLoadingList(true);
    try {
      const qVal = searchOverride !== undefined ? searchOverride : search;
      const res = await api.get<{ items: ParcelOwner[] }>('/parcel-owners', {
        params: { projectId: project.id, q: qVal.trim() || undefined },
      });
      setOwners(res.data.items);
    } catch {
      message.error('Không thể tải danh sách hồ sơ quy chủ.');
    } finally {
      setLoadingList(false);
    }
  };

  const filteredOwners = owners.filter((o) => {
    if (signingFilter === 'signed') return o.signingStatus === 'signed';
    if (signingFilter === 'unsigned') return o.signingStatus !== 'signed';
    return true;
  });

  useEffect(() => {
    fetchOwners();
  }, [project.id]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [camera.lat, camera.lng],
      zoom: camera.zoom,
      zoomControl: false,
      attributionControl: false,
    });
    L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', { maxZoom: 21 }).addTo(map);
    markerGroupRef.current = L.layerGroup().addTo(map);
    map.on('mousemove', (e: L.LeafletMouseEvent) => setCursorVn(wgs84ToVn2000(e.latlng.lng, e.latlng.lat)));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = async (e: L.LeafletMouseEvent) => {
      if (!addingMode) return;
      const res = await api.post<ParcelOwner>('/parcel-owners', {
        projectId: project.id,
        lat: e.latlng.lat,
        lng: e.latlng.lng,
        owner: { hoTenChuHo: 'Chủ thửa mới', cccd: '', diaChi: 'Xã Bình Minh, Kim Sơn, Ninh Bình' },
      });
      setOwners((prev) => [res.data, ...prev]);
      setEditingRecord(res.data);
      setAddingMode(false);
      message.success('Đã gắn điểm chủ thửa mới trên bản đồ.');
    };
    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
    };
  }, [addingMode, project.id]);

  useEffect(() => {
    const group = markerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    for (const o of filteredOwners) {
      const m = L.circleMarker([o.lat, o.lng], {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: o.signingStatus === 'signed' ? '#16a34a' : '#d9232e',
        fillOpacity: 0.95,
      }).addTo(group);
      m.bindTooltip(`${o.owner.hoTenChuHo} (${o.parcel.soThua ? `Thửa ${o.parcel.soThua}` : 'Chưa gán thửa'})`);
      m.on('click', () => setEditingRecord(o));
    }
  }, [filteredOwners]);

  const handleSave = async (updated: ParcelOwner) => {
    try {
      const res = await api.put<ParcelOwner>(`/parcel-owners/${updated.id}`, updated);
      setOwners((prev) => prev.map((x) => (x.id === updated.id ? res.data : x)));
      message.success('Đã lưu hồ sơ Quy chủ đất (9 tab).');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Lưu hồ sơ Quy chủ đất thất bại.';
      message.error(msg);
      throw err;
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/parcel-owners/${id}`);
      setOwners((prev) => prev.filter((x) => x.id !== id));
      message.success('Đã xóa hồ sơ chủ thửa.');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Không thể xóa hồ sơ chủ thửa.';
      message.error(msg);
    }
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const token = localStorage.getItem('geotwin_token');
      const r = await fetch(`/api/v1/parcel-owners/export/excel?projectId=${encodeURIComponent(project.id)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) {
        let errMsg = `Xuất tệp Excel thất bại (HTTP ${r.status}).`;
        try {
          const errData = (await r.json()) as { message?: string };
          if (errData?.message) errMsg = errData.message;
        } catch {
          // ignore non-JSON error body
        }
        throw new Error(errMsg);
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quy-chu-dat-${project.id}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      message.success('Đã xuất tệp Excel thành công.');
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Xuất tệp Excel thất bại.');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleImportExcel: NonNullable<UploadProps['customRequest']> = async ({
    file,
    onSuccess,
    onError,
  }) => {
    setImportingExcel(true);
    try {
      const fd = new FormData();
      fd.append('file', file as Blob);
      fd.append('projectId', project.id);
      const res = await api.post<{ imported?: number; count?: number; message?: string }>(
        '/parcel-owners/import/excel',
        fd,
      );
      await fetchOwners();
      const importedCount = res.data?.imported ?? res.data?.count;
      if (importedCount === 0) {
        message.warning('Không nhập được hồ sơ nào. Kiểm tra lại tên cột Excel (Họ tên chủ hộ, CCCD, Số tờ, Số thửa...).');
      } else {
        message.success(
          importedCount !== undefined
            ? `Đã nhập thành công ${importedCount} hồ sơ từ Excel.`
            : res.data?.message || 'Đã nhập dữ liệu Quy chủ đất từ Excel thành công.',
        );
      }
      onSuccess?.(res.data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Nhập file Excel thất bại.';
      message.error(msg);
      onError?.(err instanceof Error ? err : new Error(msg));
    } finally {
      setImportingExcel(false);
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Left Parcel Owner Registry Panel */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          bottom: 56,
          width: 390,
          zIndex: 900,
          background: '#ffffff',
          borderRadius: 12,
          boxShadow: '0 10px 30px rgba(15,23,42,0.2)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: 14, borderBottom: '1px solid #e5e9f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            <Space>
              <TeamOutlined />
              <Text strong>
                Danh sách Quy chủ ({signingFilter === 'all' ? owners.length : `${filteredOwners.length}/${owners.length}`})
              </Text>
            </Space>
            <Space size={6} wrap>
              <Tooltip title="Click bản đồ để thêm chủ thửa">
                <Button
                  size="small"
                  type={addingMode ? 'primary' : 'default'}
                  danger={addingMode}
                  icon={<PlusCircleOutlined />}
                  onClick={() => {
                    setAddingMode(!addingMode);
                    if (!addingMode) message.info('Click trực tiếp lên bản đồ để đặt vị trí chủ thửa mới.');
                  }}
                >
                  Thêm
                </Button>
              </Tooltip>
              <Button size="small" icon={<DownloadOutlined />} loading={exportingExcel} onClick={handleExportExcel}>
                Excel
              </Button>
              <Upload
                accept=".xlsx,.xls"
                showUploadList={false}
                customRequest={handleImportExcel}
              >
                <Button size="small" icon={<UploadOutlined />} loading={importingExcel}>
                  Nhập Excel
                </Button>
              </Upload>
            </Space>
          </div>
          <Input
            size="small"
            allowClear
            placeholder="Tìm chủ hộ, CCCD, địa chỉ, số tờ, số thửa..."
            value={search}
            onChange={(e) => {
              const val = e.target.value;
              setSearch(val);
              if (val === '') {
                void fetchOwners('');
              }
            }}
            onPressEnter={() => void fetchOwners()}
            suffix={<SearchOutlined onClick={() => void fetchOwners()} style={{ cursor: 'pointer' }} />}
          />
          <Segmented
            size="small"
            block
            value={signingFilter}
            onChange={(val) => setSigningFilter(val as 'all' | 'signed' | 'unsigned')}
            options={[
              { label: 'Tất cả', value: 'all' },
              { label: 'Đã ký', value: 'signed' },
              { label: 'Chưa ký', value: 'unsigned' },
            ]}
            style={{ marginTop: 8 }}
          />
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px' }}>
          <List
            loading={loadingList}
            dataSource={filteredOwners}
            renderItem={(o) => (
              <List.Item
                actions={[
                  <Button key="edit" size="small" icon={<EditOutlined />} onClick={() => setEditingRecord(o)} />,
                  <Popconfirm
                    key="del"
                    title="Xóa hồ sơ quy chủ này?"
                    okText="Xóa"
                    cancelText="Hủy"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => handleDelete(o.id)}
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space style={{ cursor: 'pointer' }} onClick={() => mapRef.current?.setView([o.lat, o.lng], 19)}>
                      <Text strong>{o.owner.hoTenChuHo}</Text>
                      <Tag color={o.signingStatus === 'signed' ? 'green' : 'orange'}>
                        {o.signingStatus === 'signed' ? 'Đã ký' : 'Chưa ký'}
                      </Tag>
                    </Space>
                  }
                  description={
                    <Space direction="vertical" size={1}>
                      <Text type="secondary" style={{ fontSize: 11 }}>CCCD: {o.owner.cccd || '—'}</Text>
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        Tờ {o.parcel.soTo ?? '-'} · Thửa {o.parcel.soThua ?? '-'} · {o.parcel.dienTich ?? 0} m²
                      </Text>
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        </div>
      </div>

      <div className="map-status-bar">
        <span><strong>VN-2000 (EPSG:3405)</strong></span>
        <span>X: {cursorVn.x.toFixed(3)}</span>
        <span>Y: {cursorVn.y.toFixed(3)}</span>
      </div>

      <ParcelOwnerModal
        open={Boolean(editingRecord)}
        record={editingRecord}
        onClose={() => setEditingRecord(null)}
        onSave={handleSave}
      />
    </div>
  );
};
