import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import * as XLSX from 'xlsx';
import { Button, Checkbox, Divider, List, Select, Slider, Space, Spin, Switch, Tag, Tooltip, Typography, message } from 'antd';
import {
  BgColorsOutlined,
  CloudUploadOutlined,
  AppstoreOutlined,
  ReloadOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useOutletContext } from 'react-router-dom';
import type { WorkspaceOutletContext } from '../projects/ProjectWorkspaceLayout';

const { Text } = Typography;

type PcPanel = null | 'layers' | 'colorFilter' | 'forestry' | 'settings';
type ColorMode = 'RGB' | 'INTENSITY' | 'CLASSIFICATION' | 'ELEVATION' | 'LOD';
type SizeMode = 'FIXED' | 'ATTENUATED' | 'ADAPTIVE';
type CameraPreset = 'top' | 'side' | 'isometric' | 'home';

const DEFAULT_CENTER = { lng: 106.1021, lat: 20.06845 };
const DEMO_POINT_COUNT = 720;
const MIN_FILTER_H = 0;
const MAX_FILTER_H = 20;

interface DemoPointMeta {
  primitive: Cesium.PointPrimitive;
  lng: number;
  lat: number;
  elevation: number;
  rgb: Cesium.Color;
  intensity: number;
  classification: 2 | 3 | 5 | 6;
  lod: 0 | 1 | 2 | 3;
}

function getBasePointColor(meta: DemoPointMeta, colorMode: ColorMode, minH: number, maxH: number): Cesium.Color {
  const span = Math.max(0.1, maxH - minH);
  const normH = Math.min(1, Math.max(0, (meta.elevation - minH) / span));

  switch (colorMode) {
    case 'RGB':
      return meta.rgb;
    case 'INTENSITY': {
      const v = 0.2 + meta.intensity * 0.8;
      return new Cesium.Color(v, v * 0.95, v * 0.85, 1);
    }
    case 'CLASSIFICATION': {
      switch (meta.classification) {
        case 2:
          return Cesium.Color.fromCssColorString('#b45309'); // Ground
        case 3:
          return Cesium.Color.fromCssColorString('#84cc16'); // Low vegetation
        case 5:
          return Cesium.Color.fromCssColorString('#15803d'); // High vegetation / canopy
        case 6:
          return Cesium.Color.fromCssColorString('#ef4444'); // Building / structure
      }
      break;
    }
    case 'ELEVATION':
      return Cesium.Color.fromHsl(0.64 - normH * 0.64, 0.88, 0.52);
    case 'LOD': {
      const lodColors = ['#38bdf8', '#22c55e', '#f59e0b', '#e879f9'];
      return Cesium.Color.fromCssColorString(lodColors[meta.lod] ?? '#38bdf8');
    }
  }
  return meta.rgb;
}

function applyShadingToColor(
  base: Cesium.Color,
  meta: DemoPointMeta,
  edlEnabled: boolean,
  edlStrength: number,
  edlRadius: number,
  minH: number,
  maxH: number,
): Cesium.Color {
  if (!edlEnabled) {
    return base.clone();
  }
  const span = Math.max(0.1, maxH - minH);
  const normH = Math.min(1, Math.max(0, (meta.elevation - minH) / span));
  const contrastFactor = 1 + (edlStrength - 0.4) * 0.45 + (edlRadius - 1.4) * 0.12;
  const heightGain = 0.72 + normH * 0.48;
  const scale = Math.max(0.45, Math.min(1.45, contrastFactor * heightGain));
  return new Cesium.Color(
    Math.min(1, Math.max(0, base.red * scale)),
    Math.min(1, Math.max(0, base.green * scale)),
    Math.min(1, Math.max(0, base.blue * scale)),
    1,
  );
}

export const PointcloudView: React.FC = () => {
  const { project, camera } = useOutletContext<WorkspaceOutletContext>();
  const centerLng = project.center?.lng ?? camera?.lng ?? DEFAULT_CENTER.lng;
  const centerLat = project.center?.lat ?? camera?.lat ?? DEFAULT_CENTER.lat;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const pointCollectionRef = useRef<Cesium.PointPrimitiveCollection | null>(null);
  const demoPointsMetaRef = useRef<DemoPointMeta[]>([]);
  const tilesetsRef = useRef<Map<string, { url: string; tileset: Cesium.Cesium3DTileset }>>(new Map());
  const loadingIdsRef = useRef<Set<string>>(new Set());
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const [panel, setPanel] = useState<PcPanel>('settings');
  const [pcLayers, setPcLayers] = useState(project.pointcloudLayers);
  const [tilesetLoading, setTilesetLoading] = useState(false);
  const [failedLayerIds, setFailedLayerIds] = useState<Set<string>>(new Set());

  const [colorMode, setColorMode] = useState<ColorMode>('RGB');
  const [sizeMode, setSizeMode] = useState<SizeMode>('ATTENUATED');
  const [pointSize, setPointSize] = useState<number>(3);
  const [edlEnabled, setEdlEnabled] = useState(true);
  const [edlRadius, setEdlRadius] = useState(1.4);
  const [edlStrength, setEdlStrength] = useState(0.4);

  // Forestry / Height analysis & Excel import
  const [heightRange, setHeightRange] = useState<[number, number]>([MIN_FILTER_H, MAX_FILTER_H]);
  const [coordSystem, setCoordSystem] = useState<'WGS84' | 'VN2000'>('WGS84');
  const [excelImportInfo, setExcelImportInfo] = useState<{ fileName: string; rowCount: number } | null>(null);
  const [demoSeedVersion, setDemoSeedVersion] = useState(0);

  const flyToPreset = (preset: CameraPreset) => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    switch (preset) {
      case 'top':
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(centerLng, centerLat, 260),
          orientation: { heading: 0, pitch: Cesium.Math.toRadians(-89.5), roll: 0 },
          duration: 0.8,
        });
        break;
      case 'side':
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(centerLng, centerLat - 0.0024, 35),
          orientation: { heading: 0, pitch: Cesium.Math.toRadians(-8), roll: 0 },
          duration: 0.8,
        });
        break;
      case 'isometric':
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(centerLng - 0.0018, centerLat - 0.0018, 180),
          orientation: { heading: Cesium.Math.toRadians(45), pitch: Cesium.Math.toRadians(-35), roll: 0 },
          duration: 0.8,
        });
        break;
      case 'home':
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(centerLng, centerLat - 0.002, 220),
          orientation: { heading: 0, pitch: Cesium.Math.toRadians(-35), roll: 0 },
          duration: 0.8,
        });
        break;
    }
  };

  // Initialize Cesium Viewer & PointPrimitiveCollection
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;
    const viewer = new Cesium.Viewer(containerRef.current, {
      animation: false,
      timeline: false,
      baseLayerPicker: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: false,
      fullscreenButton: false,
      infoBox: false,
      selectionIndicator: false,
    });

    viewer.scene.globe.depthTestAgainstTerrain = true;
    const points = viewer.scene.primitives.add(new Cesium.PointPrimitiveCollection()) as Cesium.PointPrimitiveCollection;
    pointCollectionRef.current = points;

    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(centerLng, centerLat - 0.002, 220),
      orientation: { heading: 0, pitch: Cesium.Math.toRadians(-35), roll: 0 },
      duration: 1.0,
    });

    viewerRef.current = viewer;
    return () => {
      loadingIdsRef.current.clear();
      tilesetsRef.current.clear();
      demoPointsMetaRef.current = [];
      pointCollectionRef.current = null;
      viewer.destroy();
      viewerRef.current = null;
    };
  }, []);

  // Populate demo pointcloud metadata centered on project.center
  useEffect(() => {
    const collection = pointCollectionRef.current;
    const viewer = viewerRef.current;
    if (!collection || !viewer || viewer.isDestroyed()) return;

    collection.removeAll();
    const metas: DemoPointMeta[] = [];

    for (let i = 0; i < DEMO_POINT_COUNT; i++) {
      // Deterministic pseudo-random distribution around project.center
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 78.233 + 1.5) * 43758.5453;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 39.425 + 3.1) * 43758.5453;
      const r3 = s3 - Math.floor(s3);

      const dLng = (r1 - 0.5) * 0.0022;
      const dLat = (r2 - 0.5) * 0.0022;
      const lng = centerLng + dLng;
      const lat = centerLat + dLat;

      let classification: 2 | 3 | 5 | 6;
      let elevation: number;
      let rgb: Cesium.Color;
      if (i % 5 === 0) {
        classification = 2;
        elevation = 0.5 + r3 * 2.5;
        rgb = Cesium.Color.fromCssColorString('#9ca3af');
      } else if (i % 5 === 1) {
        classification = 3;
        elevation = 2.5 + r3 * 3.5;
        rgb = Cesium.Color.fromCssColorString('#65a30d');
      } else if (i % 5 === 2 || i % 5 === 3) {
        classification = 5;
        elevation = 5.5 + r3 * 10.5;
        rgb = Cesium.Color.fromCssColorString('#16a34a');
      } else {
        classification = 6;
        elevation = 4.0 + r3 * 8.0;
        rgb = Cesium.Color.fromCssColorString('#cbd5e1');
      }

      const intensity = 0.2 + r3 * 0.8;
      const lod = (i % 4) as 0 | 1 | 2 | 3;

      const primitive = collection.add({
        position: Cesium.Cartesian3.fromDegrees(lng, lat, elevation),
        pixelSize: pointSize,
        color: rgb,
      });

      metas.push({
        primitive,
        lng,
        lat,
        elevation,
        rgb,
        intensity,
        classification,
        lod,
      });
    }

    demoPointsMetaRef.current = metas;
    setDemoSeedVersion((v) => v + 1);
  }, [centerLng, centerLat]);

  // Sync pcLayers when project data refreshes
  useEffect(() => {
    setPcLayers((prev) => {
      const prevMap = new Map(prev.map((l) => [l.id, l]));
      return project.pointcloudLayers.map((l) => {
        const existing = prevMap.get(l.id);
        return existing ? { ...l, visible: existing.visible } : l;
      });
    });
  }, [project.pointcloudLayers]);

  // Load/toggle Cesium 3D Tilesets for pointcloudLayers with non-empty tilesetUrl
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    let cancelled = false;

    const activeIds = new Set(pcLayers.map((l) => l.id));
    for (const [id, entry] of tilesetsRef.current.entries()) {
      const matched = pcLayers.find((l) => l.id === id);
      const urlChanged = matched && matched.tilesetUrl.trim() !== entry.url;
      if (!activeIds.has(id) || urlChanged || !matched?.tilesetUrl.trim()) {
        viewer.scene.primitives.remove(entry.tileset);
        tilesetsRef.current.delete(id);
      }
    }

    pcLayers.forEach((pc) => {
      const url = pc.tilesetUrl.trim();
      if (!url) return;
      const existing = tilesetsRef.current.get(pc.id);
      if (existing) {
        existing.tileset.show = pc.visible;
        return;
      }
      if (!pc.visible || loadingIdsRef.current.has(pc.id)) return;

      loadingIdsRef.current.add(pc.id);
      setTilesetLoading(true);

      Cesium.Cesium3DTileset.fromUrl(url)
        .then((tileset) => {
          if (cancelled || !viewerRef.current || viewerRef.current.isDestroyed()) {
            return;
          }
          tileset.show = true;
          tileset.pointCloudShading = new Cesium.PointCloudShading({
            attenuation: sizeMode !== 'FIXED',
            geometricErrorScale: sizeMode === 'ADAPTIVE' ? 1.5 : 1.0,
            maximumAttenuation: pointSize,
            eyeDomeLighting: edlEnabled,
            eyeDomeLightingRadius: edlRadius,
            eyeDomeLightingStrength: edlStrength,
          });
          viewerRef.current.scene.primitives.add(tileset);
          tilesetsRef.current.set(pc.id, { url, tileset });
          setFailedLayerIds((prev) => {
            if (!prev.has(pc.id)) return prev;
            const next = new Set(prev);
            next.delete(pc.id);
            return next;
          });
        })
        .catch(() => {
          if (!cancelled) {
            setFailedLayerIds((prev) => {
              const next = new Set(prev);
              next.add(pc.id);
              return next;
            });
            message.warning(`Không thể tải Pointcloud Tileset: ${pc.name}. Hiển thị dữ liệu mẫu.`);
          }
        })
        .finally(() => {
          loadingIdsRef.current.delete(pc.id);
          if (!viewerRef.current?.isDestroyed()) {
            setTilesetLoading(loadingIdsRef.current.size > 0);
          }
        });
    });

    return () => {
      cancelled = true;
    };
  }, [pcLayers]);

  // Apply shading, colorMode, pointSize, sizeMode, EDL, layer visibility & height filter
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    // 1. Update loaded Cesium3DTileset pointCloudShading
    for (const { tileset } of tilesetsRef.current.values()) {
      tileset.pointCloudShading = new Cesium.PointCloudShading({
        attenuation: sizeMode !== 'FIXED',
        geometricErrorScale: sizeMode === 'ADAPTIVE' ? 1.5 : 1.0,
        maximumAttenuation: pointSize,
        eyeDomeLighting: edlEnabled,
        eyeDomeLightingRadius: edlRadius,
        eyeDomeLightingStrength: edlStrength,
      });
    }

    // 2. Toggle fallback PointPrimitiveCollection visibility based on layer checkboxes
    const collection = pointCollectionRef.current;
    if (collection) {
      const showFallback =
        pcLayers.length === 0 ||
        pcLayers.some((pc) => pc.visible && (!pc.tilesetUrl.trim() || failedLayerIds.has(pc.id) || !tilesetsRef.current.has(pc.id)));
      collection.show = showFallback;
    }

    // 3. Dynamically update fallback PointPrimitiveCollection points
    const metas = demoPointsMetaRef.current;
    if (metas.length === 0) return;

    let minDataH = Infinity;
    let maxDataH = -Infinity;
    for (const m of metas) {
      if (m.elevation < minDataH) minDataH = m.elevation;
      if (m.elevation > maxDataH) maxDataH = m.elevation;
    }
    const elevSpan = Math.max(0.1, maxDataH - minDataH);
    const [minFilter, maxFilter] = heightRange;

    for (const meta of metas) {
      const inRange = meta.elevation >= minFilter && meta.elevation <= maxFilter;
      meta.primitive.show = inRange;

      if (sizeMode === 'FIXED') {
        meta.primitive.pixelSize = pointSize;
      } else if (sizeMode === 'ATTENUATED') {
        const factor = 0.72 + 0.56 * ((meta.elevation - minDataH) / elevSpan);
        meta.primitive.pixelSize = Math.max(1, Number((pointSize * factor).toFixed(2)));
      } else {
        const factor = 1.25 - meta.lod * 0.18;
        meta.primitive.pixelSize = Math.max(1, Number((pointSize * factor).toFixed(2)));
      }

      const baseColor = getBasePointColor(meta, colorMode, minDataH, maxDataH);
      meta.primitive.color = applyShadingToColor(
        baseColor,
        meta,
        edlEnabled,
        edlStrength,
        edlRadius,
        minDataH,
        maxDataH,
      );

      if (edlEnabled) {
        meta.primitive.outlineWidth = Math.min(2, Number((edlRadius * 0.55).toFixed(2)));
        meta.primitive.outlineColor = Cesium.Color.BLACK.withAlpha(Math.min(0.85, 0.25 + edlStrength * 0.35));
      } else {
        meta.primitive.outlineWidth = 0;
      }
    }
  }, [
    colorMode,
    sizeMode,
    pointSize,
    edlEnabled,
    edlRadius,
    edlStrength,
    heightRange,
    pcLayers,
    failedLayerIds,
    demoSeedVersion,
  ]);

  const heightStats = useMemo(() => {
    const metas = demoPointsMetaRef.current;
    const total = metas.length;
    if (total === 0) {
      return { total: 0, visible: 0, minH: 0, maxH: 0, avgH: 0 };
    }
    const [minFilter, maxFilter] = heightRange;
    let visible = 0;
    let minH = Infinity;
    let maxH = -Infinity;
    let sumH = 0;

    for (const m of metas) {
      if (m.elevation >= minFilter && m.elevation <= maxFilter) {
        visible += 1;
        if (m.elevation < minH) minH = m.elevation;
        if (m.elevation > maxH) maxH = m.elevation;
        sumH += m.elevation;
      }
    }
    return {
      total,
      visible,
      minH: visible > 0 ? minH : 0,
      maxH: visible > 0 ? maxH : 0,
      avgH: visible > 0 ? sumH / visible : 0,
    };
  }, [heightRange, demoSeedVersion]);

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        message.warning('Tệp Excel không có sheet dữ liệu nào.');
        return;
      }
      const sheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      setExcelImportInfo({ fileName: file.name, rowCount: rows.length });
      message.success(`Đã nhập ${rows.length} dòng dữ liệu từ "${file.name}" (${coordSystem}).`);
    } catch {
      message.error('Không thể đọc tệp Excel/CSV. Vui lòng kiểm tra lại định dạng.');
    } finally {
      e.target.value = '';
    }
  };

  const toggle = (p: PcPanel) => setPanel((prev) => (prev === p ? null : p));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {tilesetLoading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(15, 23, 42, 0.25)',
            zIndex: 850,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              background: 'rgba(20, 23, 26, 0.86)',
              color: '#ffffff',
              padding: '12px 18px',
              borderRadius: 10,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
            }}
          >
            <Spin size="small" />
            <Text style={{ color: '#ffffff', fontSize: 13 }}>Đang tải Pointcloud Tileset...</Text>
          </div>
        </div>
      )}

      {/* Compact Camera Preset Toolbar */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          zIndex: 900,
          background: 'rgba(20, 23, 26, 0.88)',
          backdropFilter: 'blur(8px)',
          padding: 6,
          borderRadius: 10,
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          gap: 6,
        }}
      >
        <Button size="small" ghost onClick={() => flyToPreset('top')}>
          Trên xuống
        </Button>
        <Button size="small" ghost onClick={() => flyToPreset('side')}>
          Ngang
        </Button>
        <Button size="small" ghost onClick={() => flyToPreset('isometric')}>
          Phối cảnh
        </Button>
        <Button size="small" type="primary" danger onClick={() => flyToPreset('home')}>
          Đặt lại
        </Button>
      </div>

      <div className="map-floating-toolbar">
        <Tooltip placement="left" title="Đặt lại góc nhìn">
          <button className="map-tool-btn" onClick={() => flyToPreset('home')}>
            <ReloadOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Các lớp Pointcloud (.las)">
          <button className={`map-tool-btn ${panel === 'layers' ? 'active' : ''}`} onClick={() => toggle('layers')}>
            <AppstoreOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Lọc theo màu">
          <button className={`map-tool-btn ${panel === 'colorFilter' ? 'active' : ''}`} onClick={() => toggle('colorFilter')}>
            <BgColorsOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Quản lý rừng & Phân tích độ cao">
          <button className={`map-tool-btn ${panel === 'forestry' ? 'active' : ''}`} onClick={() => toggle('forestry')}>
            <CloudUploadOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Cài đặt hiển thị & EDL">
          <button className={`map-tool-btn ${panel === 'settings' ? 'active' : ''}`} onClick={() => toggle('settings')}>
            <SettingOutlined />
          </button>
        </Tooltip>
      </div>

      {panel && (
        <div className="map-floating-panel" style={{ padding: 16 }}>
          {panel === 'layers' && (
            <>
              <Text strong>Các lớp Pointcloud ({pcLayers.length})</Text>
              <Divider style={{ margin: '10px 0' }} />
              <List
                size="small"
                dataSource={pcLayers}
                renderItem={(pc) => {
                  const hasUrl = Boolean(pc.tilesetUrl.trim());
                  const hasFailed = failedLayerIds.has(pc.id);
                  return (
                    <List.Item style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <Checkbox
                        checked={pc.visible}
                        onChange={(e) =>
                          setPcLayers((prev) => prev.map((x) => (x.id === pc.id ? { ...x, visible: e.target.checked } : x)))
                        }
                      >
                        <Text style={{ fontSize: 12 }}>{pc.name}</Text>
                      </Checkbox>
                      {!hasUrl ? (
                        <Tag color="default" style={{ fontSize: 10, marginInlineEnd: 0, flexShrink: 0 }}>
                          Chưa có URL
                        </Tag>
                      ) : hasFailed ? (
                        <Tag color="orange" style={{ fontSize: 10, marginInlineEnd: 0, flexShrink: 0 }}>
                          Dữ liệu mẫu
                        </Tag>
                      ) : null}
                    </List.Item>
                  );
                }}
              />
            </>
          )}

          {panel === 'colorFilter' && (
            <>
              <Text strong>Lọc điểm theo chế độ màu</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Space direction="vertical" style={{ width: '100%' }} size={10}>
                <Select
                  value={colorMode}
                  onChange={setColorMode}
                  style={{ width: '100%' }}
                  options={[
                    { value: 'RGB', label: 'Màu thực (RGB)' },
                    { value: 'INTENSITY', label: 'Cường độ (Intensity)' },
                    { value: 'CLASSIFICATION', label: 'Phân loại (Classification)' },
                    { value: 'ELEVATION', label: 'Độ cao (Elevation)' },
                    { value: 'LOD', label: 'Mức LOD' },
                  ]}
                />
                <Text type="secondary" style={{ fontSize: 11 }}>
                  Chế độ màu hiện tại được áp dụng trực tiếp lên đám mây điểm 3D.
                </Text>
              </Space>
            </>
          )}

          {panel === 'forestry' && (
            <>
              <Text strong>Quản lý rừng &amp; Phân tích độ cao</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Space direction="vertical" style={{ width: '100%' }} size={12}>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Lọc khoảng cao độ (m): <strong>{heightRange[0].toFixed(1)} m – {heightRange[1].toFixed(1)} m</strong>
                  </Text>
                  <Slider
                    range
                    min={MIN_FILTER_H}
                    max={MAX_FILTER_H}
                    step={0.5}
                    value={heightRange}
                    onChange={(val) => setHeightRange(val as [number, number])}
                  />
                </div>

                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text type="secondary">Điểm hiển thị:</Text>
                    <Text strong>{heightStats.visible} / {heightStats.total}</Text>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                    <Text type="secondary">Cao min / max:</Text>
                    <Text strong>{heightStats.minH.toFixed(1)} m / {heightStats.maxH.toFixed(1)} m</Text>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                    <Text type="secondary">Cao độ trung bình:</Text>
                    <Text strong>{heightStats.avgH.toFixed(2)} m</Text>
                  </div>
                </div>

                <Select
                  value={coordSystem}
                  onChange={setCoordSystem}
                  style={{ width: '100%' }}
                  options={[
                    { value: 'WGS84', label: 'Quốc tế (WGS84)' },
                    { value: 'VN2000', label: 'VN-2000 (EPSG:3405)' },
                  ]}
                />

                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  style={{ display: 'none' }}
                  onChange={handleExcelFileChange}
                />
                <Button
                  type="primary"
                  danger
                  block
                  icon={<CloudUploadOutlined />}
                  onClick={() => excelInputRef.current?.click()}
                >
                  Nhập file Excel
                </Button>

                {excelImportInfo && (
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    Đã nhập: <strong>{excelImportInfo.fileName}</strong> ({excelImportInfo.rowCount} dòng)
                  </Text>
                )}
              </Space>
            </>
          )}

          {panel === 'settings' && (
            <>
              <Text strong>Hiển thị Pointcloud &amp; EDL</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Space direction="vertical" style={{ width: '100%' }} size={10}>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>Màu điểm</Text>
                  <Select
                    value={colorMode}
                    onChange={setColorMode}
                    style={{ width: '100%', marginTop: 4 }}
                    options={[
                      { value: 'RGB', label: 'RGB' },
                      { value: 'INTENSITY', label: 'Cường độ (Intensity)' },
                      { value: 'CLASSIFICATION', label: 'Phân loại (Classification)' },
                      { value: 'ELEVATION', label: 'Độ cao (Elevation)' },
                      { value: 'LOD', label: 'Mức LOD' },
                    ]}
                  />
                </div>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>Kiểu cỡ điểm</Text>
                  <Select
                    value={sizeMode}
                    onChange={setSizeMode}
                    style={{ width: '100%', marginTop: 4 }}
                    options={[
                      { value: 'FIXED', label: 'FIXED' },
                      { value: 'ATTENUATED', label: 'ATTENUATED' },
                      { value: 'ADAPTIVE', label: 'ADAPTIVE' },
                    ]}
                  />
                </div>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>Cỡ điểm: {pointSize}px</Text>
                  <Slider min={1} max={10} value={pointSize} onChange={setPointSize} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>EDL (làm nổi cạnh)</Text>
                  <Switch checked={edlEnabled} onChange={setEdlEnabled} />
                </div>
                {edlEnabled && (
                  <>
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>Bán kính EDL: {edlRadius}</Text>
                      <Slider min={0.5} max={3} step={0.1} value={edlRadius} onChange={setEdlRadius} />
                    </div>
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>Cường độ EDL: {edlStrength}</Text>
                      <Slider min={0.1} max={2} step={0.1} value={edlStrength} onChange={setEdlStrength} />
                    </div>
                  </>
                )}
              </Space>
            </>
          )}
        </div>
      )}

      <div className="map-status-bar">
        <Tag color="purple" style={{ margin: 0 }}>CESIUM POINTCLOUD</Tag>
        <span>EDL: {edlEnabled ? 'ON' : 'OFF'} · Mode: {colorMode} · Điểm: {heightStats.visible}/{heightStats.total}</span>
      </div>
    </div>
  );
};
