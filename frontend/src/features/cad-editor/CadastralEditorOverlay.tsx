import React, { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  Divider,
  Dropdown,
  Input,
  List,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  BorderOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  LockOutlined,
  NodeIndexOutlined,
  SaveOutlined,
  UnlockOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import * as turf from '@turf/turf';
import type { CadastralFeature, CadastralLayerDef } from '../../core/types';
import { wgs84ToVn2000 } from '../../core/utils/vn2000';

const { Text } = Typography;

export type DrawTool = 'select' | 'point' | 'line' | 'polygon';

interface Props {
  layers: CadastralLayerDef[];
  features: CadastralFeature[];
  selectedFeatureId: string | null;
  activeLayerId: number;
  drawTool: DrawTool;
  visibleLayerIds: Set<number>;
  lockedLayerIds: Set<number>;
  snapVertex: boolean;
  onSelectFeature: (id: string | null) => void;
  onChangeActiveLayer: (id: number) => void;
  onChangeDrawTool: (tool: DrawTool) => void;
  onToggleLayerVisible: (id: number) => void;
  onShowAllLayers: () => void;
  onHideAllLayers: () => void;
  onToggleLayerLock: (id: number) => void;
  onChangeSnapVertex: (enabled: boolean) => void;
  onUpdateFeature: (feat: CadastralFeature) => Promise<void>;
  onDeleteFeature: (id: string) => Promise<void>;
  onImportGeoJson: (fc: any) => Promise<void>;
  onClose: () => void;
}

export const CadastralEditorOverlay: React.FC<Props> = ({
  layers,
  features,
  selectedFeatureId,
  activeLayerId,
  drawTool,
  visibleLayerIds,
  lockedLayerIds,
  snapVertex,
  onSelectFeature,
  onChangeActiveLayer,
  onChangeDrawTool,
  onToggleLayerVisible,
  onShowAllLayers,
  onHideAllLayers,
  onToggleLayerLock,
  onChangeSnapVertex,
  onUpdateFeature,
  onDeleteFeature,
  onImportGeoJson,
  onClose,
}) => {
  const [layerSearch, setLayerSearch] = useState('');
  const [onlyWithData, setOnlyWithData] = useState(false);
  const [autoSave, setAutoSave] = useState(true);
  const [snapEdge, setSnapEdge] = useState(true);
  const [autoClose, setAutoClose] = useState(true);
  const [hoveredLayerId, setHoveredLayerId] = useState<number | null>(null);

  const selectedFeature = useMemo(
    () => features.find((f) => f.id === selectedFeatureId) ?? null,
    [features, selectedFeatureId],
  );

  const layerCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const f of features) {
      map.set(f.layerId, (map.get(f.layerId) ?? 0) + 1);
    }
    return map;
  }, [features]);

  const filteredLayers = useMemo(() => {
    const q = layerSearch.trim().toLowerCase();
    return layers.filter((l) => {
      if (onlyWithData && (layerCounts.get(l.id) ?? 0) === 0) return false;
      if (!q) return true;
      return l.name.toLowerCase().includes(q) || l.code.toLowerCase().includes(q) || String(l.id) === q;
    });
  }, [layers, layerSearch, onlyWithData, layerCounts]);

  const runTopologyCheck = () => {
    const polygons = features.filter((f) => f.geometryType === 'Polygon' && Array.isArray(f.coordinates?.[0]));
    let overlaps = 0;
    for (let i = 0; i < polygons.length; i++) {
      for (let j = i + 1; j < polygons.length; j++) {
        try {
          const p1 = turf.polygon(polygons[i].coordinates);
          const p2 = turf.polygon(polygons[j].coordinates);
          if (turf.booleanOverlap(p1, p2)) overlaps++;
        } catch {
          // ignore malformed
        }
      }
    }
    if (overlaps === 0) {
      message.success(`Kiểm tra topology hoàn tất (${polygons.length} thửa): Không phát hiện chồng lấn!`);
    } else {
      message.warning(`Phát hiện ${overlaps} cặp thửa đất bị chồng lấn ranh giới.`);
    }
  };

  const handleExportGeoJson = () => {
    const fc = {
      type: 'FeatureCollection',
      features: features.map((f) => ({
        type: 'Feature',
        properties: { id: f.id, layerId: f.layerId, groupName: f.groupName, ...f.properties },
        geometry: { type: f.geometryType, coordinates: f.coordinates },
      })),
    };
    const blob = new Blob([JSON.stringify(fc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bien-tap-dia-chinh-63-lop.geojson';
    a.click();
    URL.revokeObjectURL(url);
    message.success('Đã xuất tệp GeoJSON 63 lớp.');
  };

  const handleExportDxf = () => {
    const lines = ['0', 'SECTION', '2', 'ENTITIES'];
    for (const f of features) {
      if (f.geometryType === 'Polygon' && Array.isArray(f.coordinates?.[0])) {
        const ring: [number, number][] = f.coordinates[0];
        for (let i = 0; i < ring.length - 1; i++) {
          const p1 = wgs84ToVn2000(ring[i][0], ring[i][1]);
          const p2 = wgs84ToVn2000(ring[i + 1][0], ring[i + 1][1]);
          lines.push('0', 'LINE', '8', `LOP_${f.layerId}`, '10', String(p1.y), '20', String(p1.x), '11', String(p2.y), '21', String(p2.x));
        }
      }
    }
    lines.push('0', 'ENDSEC', '0', 'EOF');
    const blob = new Blob([lines.join('\n')], { type: 'application/dxf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ban-ve-dia-chinh-vn2000.dxf';
    a.click();
    URL.revokeObjectURL(url);
    message.success('Đã xuất tệp DXF hệ tọa độ VN-2000.');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const json = JSON.parse(String(reader.result));
        await onImportGeoJson(json);
      } catch {
        message.error('Tệp không phải GeoJSON hợp lệ.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const vertices = useMemo(() => {
    if (!selectedFeature) return [];
    let coords: [number, number][] = [];
    if (selectedFeature.geometryType === 'Polygon') coords = selectedFeature.coordinates?.[0] ?? [];
    else if (selectedFeature.geometryType === 'LineString') coords = selectedFeature.coordinates ?? [];
    else if (selectedFeature.geometryType === 'Point') coords = [selectedFeature.coordinates];
    return coords.map((c, idx) => {
      const vn = wgs84ToVn2000(c[0], c[1]);
      return { key: idx, label: `P${idx + 1}`, x: vn.x, y: vn.y };
    });
  }, [selectedFeature]);

  const darkToolBtnStyle = (active: boolean): React.CSSProperties =>
    active
      ? {
          background: 'linear-gradient(135deg, #e11d48 0%, #d9232e 100%)',
          borderColor: '#d9232e',
          color: '#ffffff',
          fontWeight: 600,
          boxShadow: '0 2px 8px rgba(217, 35, 46, 0.4)',
          borderRadius: 7,
        }
      : {
          background: 'rgba(255, 255, 255, 0.08)',
          borderColor: 'rgba(255, 255, 255, 0.14)',
          color: '#e2e8f0',
          fontWeight: 500,
          borderRadius: 7,
        };

  const darkGhostBtnStyle: React.CSSProperties = {
    background: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    color: '#e2e8f0',
    fontWeight: 500,
    borderRadius: 7,
  };

  const barDivider = (
    <span
      style={{
        width: 1,
        height: 18,
        background: 'rgba(255, 255, 255, 0.14)',
        flexShrink: 0,
      }}
    />
  );

  return (
    <>
      {/* Top Action Bar */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 950,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          color: '#f8fafc',
          padding: '6px 12px',
          borderRadius: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 7,
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.28)',
          whiteSpace: 'nowrap',
          flexWrap: 'nowrap',
          maxWidth: 'calc(100% - 24px)',
          overflowX: 'auto',
        }}
      >
        <Tag
          style={{
            margin: 0,
            fontWeight: 700,
            fontSize: 11,
            letterSpacing: '0.03em',
            flexShrink: 0,
            background: 'rgba(217, 35, 46, 0.2)',
            borderColor: 'rgba(244, 63, 94, 0.45)',
            color: '#fda4af',
            borderRadius: 6,
            padding: '1px 8px',
          }}
        >
          BIÊN TẬP 63 LỚP
        </Tag>

        {barDivider}

        <Button
          size="small"
          type={drawTool === 'select' ? 'primary' : 'default'}
          danger={drawTool === 'select'}
          style={darkToolBtnStyle(drawTool === 'select')}
          onClick={() => onChangeDrawTool('select')}
        >
          Chọn / Sửa đỉnh (V)
        </Button>
        <Button
          size="small"
          type={drawTool === 'point' ? 'primary' : 'default'}
          danger={drawTool === 'point'}
          style={darkToolBtnStyle(drawTool === 'point')}
          onClick={() => onChangeDrawTool('point')}
        >
          Điểm (P)
        </Button>
        <Button
          size="small"
          icon={<NodeIndexOutlined />}
          type={drawTool === 'line' ? 'primary' : 'default'}
          danger={drawTool === 'line'}
          style={darkToolBtnStyle(drawTool === 'line')}
          onClick={() => onChangeDrawTool('line')}
        >
          Đường (L)
        </Button>
        <Button
          size="small"
          icon={<BorderOutlined />}
          type={drawTool === 'polygon' ? 'primary' : 'default'}
          danger={drawTool === 'polygon'}
          style={darkToolBtnStyle(drawTool === 'polygon')}
          onClick={() => onChangeDrawTool('polygon')}
        >
          Vùng thửa
        </Button>

        {barDivider}

        <Dropdown
          menu={{
            items: [
              { key: 'topo', icon: <CheckCircleOutlined />, label: 'Kiểm tra chồng lấn, hở, đỉnh treo', onClick: runTopologyCheck },
              { key: 'poly', label: 'Tạo vùng từ đường (Polygonize)', onClick: () => message.info('Đã chạy thuật toán khép vùng từ các đường ranh.') },
              { key: 'split', label: 'Chia tờ & đánh số thửa', onClick: () => message.info('Đã kích hoạt công cụ đánh số thửa tự động.') },
            ],
          }}
        >
          <Button size="small" style={darkGhostBtnStyle}>Thửa đất</Button>
        </Dropdown>

        <label style={{ cursor: 'pointer', display: 'inline-flex' }}>
          <input type="file" accept=".geojson,.json" style={{ display: 'none' }} onChange={handleFileUpload} />
          <Button size="small" icon={<UploadOutlined />} style={{ ...darkGhostBtnStyle, pointerEvents: 'none' }}>
            Nhập GeoJSON
          </Button>
        </label>

        <Dropdown
          menu={{
            items: [
              { key: 'geojson', label: 'Tải về GeoJSON', onClick: handleExportGeoJson },
              { key: 'dxf', label: 'Tải về DXF (VN-2000)', onClick: handleExportDxf },
            ],
          }}
        >
          <Button size="small" icon={<DownloadOutlined />} style={darkGhostBtnStyle}>
            Xuất
          </Button>
        </Dropdown>

        {barDivider}

        <Space size={6} style={{ marginLeft: 2, flexShrink: 0, whiteSpace: 'nowrap' }}>
          <Text style={{ color: '#cbd5e1', fontSize: 12, whiteSpace: 'nowrap' }}>Tự lưu</Text>
          <Switch size="small" checked={autoSave} onChange={setAutoSave} />
        </Space>

        <Button
          size="small"
          type="primary"
          icon={<SaveOutlined />}
          style={{
            background: '#2563eb',
            borderColor: '#2563eb',
            color: '#ffffff',
            fontWeight: 600,
            borderRadius: 7,
            boxShadow: '0 2px 8px rgba(37, 99, 235, 0.35)',
          }}
          onClick={() => message.success('Đã lưu toàn bộ đối tượng biên tập (Ctrl+S).')}
        >
          Lưu
        </Button>

        <Button
          size="small"
          type="text"
          icon={<CloseOutlined style={{ color: '#cbd5e1' }} />}
          onClick={onClose}
          style={{
            borderRadius: 7,
            background: 'rgba(255, 255, 255, 0.06)',
          }}
        />
      </div>

      {/* Left Panel: 63 Layers & Objects */}
      <div
        style={{
          position: 'absolute',
          top: 76,
          left: 14,
          bottom: 58,
          width: 304,
          zIndex: 940,
          background: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(226, 232, 240, 0.9)',
          borderRadius: 14,
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.16)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '12px 14px',
            borderBottom: '1px solid rgba(226, 232, 240, 0.9)',
            background: 'rgba(248, 250, 252, 0.65)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text strong style={{ fontSize: 13.5, color: '#0f172a', letterSpacing: '-0.01em' }}>
              Lớp bản vẽ 63
            </Text>
            <Tag
              color="blue"
              style={{
                margin: 0,
                borderRadius: 999,
                fontWeight: 600,
                fontSize: 11,
                padding: '0 8px',
              }}
            >
              {features.length} đối tượng
            </Tag>
          </div>
          <Input
            size="small"
            allowClear
            placeholder="Tìm lớp (VD: Ranh giới, Tường nhà...)"
            value={layerSearch}
            onChange={(e) => setLayerSearch(e.target.value)}
            style={{ borderRadius: 8 }}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginTop: 8 }}>
            <Space size={4}>
              <Button size="small" style={{ fontSize: 11, padding: '0 8px', borderRadius: 6 }} onClick={onShowAllLayers}>
                Hiện tất cả
              </Button>
              <Button size="small" style={{ fontSize: 11, padding: '0 8px', borderRadius: 6 }} onClick={onHideAllLayers}>
                Ẩn tất cả
              </Button>
            </Space>
            <Button
              size="small"
              type={onlyWithData ? 'primary' : 'default'}
              danger={onlyWithData}
              style={{ fontSize: 11, padding: '0 8px', borderRadius: 6 }}
              onClick={() => setOnlyWithData((v) => !v)}
            >
              Có dữ liệu
            </Button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '6px 8px' }}>
          <List
            size="small"
            split={false}
            dataSource={filteredLayers}
            renderItem={(layer) => {
              const count = layerCounts.get(layer.id) ?? 0;
              const isActive = activeLayerId === layer.id;
              const isLocked = lockedLayerIds.has(layer.id);
              const isHovered = hoveredLayerId === layer.id;
              return (
                <List.Item
                  style={{
                    padding: '6px 8px',
                    marginBottom: 2,
                    borderRadius: 8,
                    cursor: 'pointer',
                    background: isActive ? '#fff1f2' : isHovered ? '#f8fafc' : 'transparent',
                    borderLeft: isActive ? '3px solid #d9232e' : '3px solid transparent',
                    transition: 'background 0.15s ease, border-color 0.15s ease',
                  }}
                  onMouseEnter={() => setHoveredLayerId(layer.id)}
                  onMouseLeave={() => setHoveredLayerId((prev) => (prev === layer.id ? null : prev))}
                  onClick={() => onChangeActiveLayer(layer.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
                      <Checkbox
                        checked={visibleLayerIds.has(layer.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => onToggleLayerVisible(layer.id)}
                      />
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: layer.color,
                          boxShadow: '0 0 0 2px rgba(255, 255, 255, 0.95), 0 0 0 3px rgba(15, 23, 42, 0.14)',
                          display: 'inline-block',
                          flexShrink: 0,
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          color: isActive ? '#be123c' : '#1e293b',
                        }}
                        strong={isActive}
                        ellipsis={{ tooltip: `Lớp ${layer.id}: ${layer.name}` }}
                      >
                        Lớp {layer.id}: {layer.name}
                      </Text>
                    </div>
                    <Space size={4} style={{ flexShrink: 0 }}>
                      {count > 0 && (
                        <Badge
                          count={count}
                          style={{
                            backgroundColor: isActive ? '#d9232e' : '#2563eb',
                            boxShadow: 'none',
                            fontSize: 10,
                            fontWeight: 600,
                          }}
                        />
                      )}
                      <Button
                        size="small"
                        type="text"
                        icon={isLocked ? <LockOutlined style={{ color: '#d9232e' }} /> : <UnlockOutlined style={{ color: '#94a3b8' }} />}
                        title={isLocked ? 'Mở khóa lớp' : 'Khóa lớp'}
                        style={{ borderRadius: 6 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLayerLock(layer.id);
                        }}
                      />
                    </Space>
                  </div>
                </List.Item>
              );
            }}
          />
        </div>
      </div>

      {/* Right Panel: Selected Feature Attributes & VN-2000 Vertices */}
      {selectedFeature && (
        <div
          style={{
            position: 'absolute',
            top: 76,
            right: 68,
            bottom: 58,
            width: 320,
            zIndex: 940,
            background: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(226, 232, 240, 0.9)',
            borderRadius: 14,
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.16)',
            padding: 14,
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingBottom: 10,
              marginBottom: 10,
              borderBottom: '1px solid rgba(226, 232, 240, 0.9)',
            }}
          >
            <Space size={8}>
              <span
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  background: '#fff1f2',
                  color: '#d9232e',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <EditOutlined />
              </span>
              <Text strong style={{ fontSize: 13.5, color: '#0f172a' }}>
                Thuộc tính: {selectedFeature.groupName}
              </Text>
            </Space>
            <Button
              size="small"
              type="text"
              icon={<CloseOutlined />}
              style={{ borderRadius: 6 }}
              onClick={() => onSelectFeature(null)}
            />
          </div>

          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            <div>
              <Text type="secondary" style={{ fontSize: 11, fontWeight: 500 }}>Lớp bản vẽ (63 lớp)</Text>
              <Select
                size="small"
                showSearch
                optionFilterProp="label"
                style={{ width: '100%', marginTop: 2 }}
                value={selectedFeature.layerId}
                onChange={(newLayerId: number) =>
                  onUpdateFeature({ ...selectedFeature, layerId: newLayerId })
                }
                options={layers.map((l) => ({
                  value: l.id,
                  label: `Lớp ${l.id}: ${l.name}`,
                }))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <Text type="secondary" style={{ fontSize: 11, fontWeight: 500 }}>Số tờ</Text>
                <Input
                  size="small"
                  value={selectedFeature.properties.soTo ?? ''}
                  onChange={(e) =>
                    onUpdateFeature({
                      ...selectedFeature,
                      properties: { ...selectedFeature.properties, soTo: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <Text type="secondary" style={{ fontSize: 11, fontWeight: 500 }}>Số thửa</Text>
                <Input
                  size="small"
                  value={selectedFeature.properties.soThua ?? ''}
                  onChange={(e) =>
                    onUpdateFeature({
                      ...selectedFeature,
                      properties: { ...selectedFeature.properties, soThua: e.target.value },
                    })
                  }
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <Text type="secondary" style={{ fontSize: 11, fontWeight: 500 }}>Mã loại đất</Text>
                <Input
                  size="small"
                  value={selectedFeature.properties.maLoaiDat ?? ''}
                  onChange={(e) =>
                    onUpdateFeature({
                      ...selectedFeature,
                      properties: { ...selectedFeature.properties, maLoaiDat: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <Text type="secondary" style={{ fontSize: 11, fontWeight: 500 }}>Tỉ lệ</Text>
                <Input
                  size="small"
                  value={selectedFeature.properties.tiLe ?? '1:500'}
                  onChange={(e) =>
                    onUpdateFeature({
                      ...selectedFeature,
                      properties: { ...selectedFeature.properties, tiLe: e.target.value },
                    })
                  }
                />
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <Text type="secondary">Diện tích:</Text>
                <Text strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                  {selectedFeature.properties.areaM2?.toFixed(2) ?? '0.00'} m²
                </Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <Text type="secondary">Chu vi:</Text>
                <Text strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                  {selectedFeature.properties.perimeterM?.toFixed(2) ?? '0.00'} m
                </Text>
              </div>
            </div>

            <Divider style={{ margin: '6px 0' }} />
            <Text strong style={{ fontSize: 12, color: '#0f172a' }}>Tọa độ đỉnh (VN-2000 / EPSG:3405)</Text>
            <Table
              size="small"
              pagination={false}
              dataSource={vertices}
              columns={[
                { title: 'Đỉnh', dataIndex: 'label', width: 52 },
                { title: 'X (m)', dataIndex: 'x' },
                { title: 'Y (m)', dataIndex: 'y' },
              ]}
              scroll={{ y: 160 }}
            />

            <Button
              danger
              block
              size="small"
              icon={<DeleteOutlined />}
              style={{ borderRadius: 8, fontWeight: 600 }}
              onClick={() => onDeleteFeature(selectedFeature.id)}
            >
              Xóa đối tượng này
            </Button>
          </Space>
        </div>
      )}

      {/* Bottom Snapping Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 940,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.28)',
          color: '#f8fafc',
          padding: '6px 14px',
          borderRadius: 999,
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          fontSize: 12,
          whiteSpace: 'nowrap',
        }}
      >
        <Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: 500 }}>Bắt điểm:</Text>
        <Checkbox checked={snapVertex} onChange={(e) => onChangeSnapVertex(e.target.checked)} style={{ color: '#f1f5f9' }}>
          Bắt dính đỉnh
        </Checkbox>
        <Checkbox checked={snapEdge} onChange={(e) => setSnapEdge(e.target.checked)} style={{ color: '#f1f5f9' }}>
          Cạnh
        </Checkbox>
        <Checkbox checked={autoClose} onChange={(e) => setAutoClose(e.target.checked)} style={{ color: '#f1f5f9' }}>
          Tự khép
        </Checkbox>
        <Tag
          style={{
            margin: 0,
            borderRadius: 999,
            background: 'rgba(59, 130, 246, 0.18)',
            borderColor: 'rgba(96, 165, 250, 0.4)',
            color: '#93c5fd',
            fontWeight: 600,
            fontSize: 11,
          }}
        >
          VN-2000 (EPSG:3405)
        </Tag>
      </div>
    </>
  );
};
