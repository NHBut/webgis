import React, { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import * as turf from '@turf/turf';
import { Button, Checkbox, Divider, InputNumber, List, Radio, Slider, Space, Spin, Switch, Tag, Tooltip, Typography, message } from 'antd';
import {
  CloudOutlined,
  ColumnWidthOutlined,
  DeleteOutlined,
  DownloadOutlined,
  FileTextOutlined,
  AppstoreOutlined,
  ReloadOutlined,
  RollbackOutlined,
  VerticalAlignMiddleOutlined,
} from '@ant-design/icons';
import { useOutletContext } from 'react-router-dom';
import { wgs84ToVn2000 } from '../../core/utils/vn2000';
import type { WorkspaceOutletContext } from '../projects/ProjectWorkspaceLayout';

const { Text } = Typography;

type Panel3D = null | 'mesh' | 'cad' | 'elevation' | 'measure' | 'flood';
type Measure3DMode = 'none' | 'point' | 'distance3d' | 'distanceFlat' | 'areaFlat';

const DEFAULT_CENTER = { lng: 106.1021, lat: 20.06845 };
const FLOOD_DELTA_LNG = 0.0045;
const FLOOD_DELTA_LAT = 0.0035;

function getFloodBoundingRing(centerLng: number, centerLat: number): Array<[number, number]> {
  return [
    [centerLng - FLOOD_DELTA_LNG, centerLat - FLOOD_DELTA_LAT],
    [centerLng + FLOOD_DELTA_LNG, centerLat - FLOOD_DELTA_LAT],
    [centerLng + FLOOD_DELTA_LNG, centerLat + FLOOD_DELTA_LAT],
    [centerLng - FLOOD_DELTA_LNG, centerLat + FLOOD_DELTA_LAT],
  ];
}

function applyTilesetElevationOffset(
  tileset: Cesium.Cesium3DTileset,
  elevationOffset: number,
  fallbackLng: number,
  fallbackLat: number,
): void {
  if (!elevationOffset) {
    tileset.modelMatrix = Cesium.Matrix4.IDENTITY.clone();
    return;
  }
  const boundingCenter = tileset.boundingSphere?.center;
  const cartographic =
    boundingCenter && !Cesium.Cartesian3.equals(boundingCenter, Cesium.Cartesian3.ZERO)
      ? Cesium.Cartographic.fromCartesian(boundingCenter)
      : Cesium.Cartographic.fromDegrees(fallbackLng, fallbackLat, 0);
  const surface = Cesium.Cartesian3.fromRadians(cartographic.longitude, cartographic.latitude, 0.0);
  const offset = Cesium.Cartesian3.fromRadians(cartographic.longitude, cartographic.latitude, elevationOffset);
  const translation = Cesium.Cartesian3.subtract(offset, surface, new Cesium.Cartesian3());
  tileset.modelMatrix = Cesium.Matrix4.fromTranslation(translation);
}

interface PickedPointInfo {
  cartesian: Cesium.Cartesian3;
  lon: number;
  lat: number;
  height: number;
  vnX: number;
  vnY: number;
}

function toPickedPointInfo(cartesian: Cesium.Cartesian3): PickedPointInfo {
  const carto = Cesium.Cartographic.fromCartesian(cartesian);
  const lon = Cesium.Math.toDegrees(carto.longitude);
  const lat = Cesium.Math.toDegrees(carto.latitude);
  const height = carto.height;
  const vn = wgs84ToVn2000(lon, lat);
  return { cartesian, lon, lat, height, vnX: vn.x, vnY: vn.y };
}

export const Mesh3DView: React.FC = () => {
  const { project, camera } = useOutletContext<WorkspaceOutletContext>();
  const centerLng = project.center?.lng ?? DEFAULT_CENTER.lng;
  const centerLat = project.center?.lat ?? DEFAULT_CENTER.lat;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const demoEntitiesRef = useRef<Cesium.Entity[]>([]);
  const floodEntityRef = useRef<Cesium.Entity | null>(null);
  const tilesetsRef = useRef<Map<string, { url: string; tileset: Cesium.Cesium3DTileset }>>(new Map());
  const loadingIdsRef = useRef<Set<string>>(new Set());
  const measureEntitiesRef = useRef<Cesium.Entity[]>([]);

  const [panel, setPanel] = useState<Panel3D>('mesh');
  const [meshLayers, setMeshLayers] = useState(project.meshLayers);
  const [tilesetLoading, setTilesetLoading] = useState(false);
  const [failedLayerIds, setFailedLayerIds] = useState<Set<string>>(new Set());
  const [cadProjection, setCadProjection] = useState<'flat' | 'drape'>('drape');
  const [cadHeightOffset, setCadHeightOffset] = useState<number>(0);

  // 3D Measurement
  const [measureMode, setMeasureMode] = useState<Measure3DMode>('none');
  const [measurePoints, setMeasurePoints] = useState<PickedPointInfo[]>([]);

  // Flood simulation
  const [floodEnabled, setFloodEnabled] = useState(false);
  const [floodMode, setFloodMode] = useState<'surface' | 'elevation'>('surface');
  const [waterHeight, setWaterHeight] = useState<number>(4.5);
  const waterHeightRef = useRef<number>(waterHeight);

  useEffect(() => {
    waterHeightRef.current = waterHeight;
  }, [waterHeight]);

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

    const initialLng = camera?.lng ?? centerLng;
    const initialLat = camera?.lat ?? centerLat;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(initialLng, initialLat - 0.0025, 280),
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-38),
        roll: 0,
      },
      duration: 1.2,
    });

    viewerRef.current = viewer;
    return () => {
      loadingIdsRef.current.clear();
      tilesetsRef.current.clear();
      demoEntitiesRef.current = [];
      measureEntitiesRef.current = [];
      floodEntityRef.current = null;
      viewer.destroy();
      viewerRef.current = null;
    };
  }, []);

  // Keep demo 3D building & parcel geometry aligned with project.center
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    for (const entity of demoEntitiesRef.current) {
      viewer.entities.remove(entity);
    }
    demoEntitiesRef.current = [];

    const building = viewer.entities.add({
      name: 'Công trình trung tâm dự án',
      position: Cesium.Cartesian3.fromDegrees(centerLng, centerLat, 4),
      box: {
        dimensions: new Cesium.Cartesian3(18, 12, 8),
        material: Cesium.Color.fromCssColorString('#e2e8f0').withAlpha(0.95),
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString('#d9232e'),
      },
    });

    const parcel = viewer.entities.add({
      name: 'Ranh giới thửa trung tâm (3D)',
      polygon: {
        hierarchy: Cesium.Cartesian3.fromDegreesArray([
          centerLng - 0.0003,
          centerLat - 0.00025,
          centerLng + 0.0003,
          centerLat - 0.00025,
          centerLng + 0.0003,
          centerLat + 0.00025,
          centerLng - 0.0003,
          centerLat + 0.00025,
        ]),
        material: Cesium.Color.fromCssColorString('#1976d2').withAlpha(0.28),
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString('#1976d2'),
        height: 0.2,
      },
    });

    demoEntitiesRef.current = [building, parcel];
  }, [centerLng, centerLat]);

  // Sync meshLayers when project data refreshes
  useEffect(() => {
    setMeshLayers((prev) => {
      const prevMap = new Map(prev.map((m) => [m.id, m]));
      return project.meshLayers.map((m) => {
        const existing = prevMap.get(m.id);
        return existing ? { ...m, visible: existing.visible } : m;
      });
    });
  }, [project.meshLayers]);

  // Load/toggle Cesium 3D Tilesets for visible mesh layers with non-empty tilesetUrl
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    let cancelled = false;

    const activeIds = new Set(meshLayers.map((m) => m.id));
    for (const [id, entry] of tilesetsRef.current.entries()) {
      const matched = meshLayers.find((m) => m.id === id);
      const urlChanged = matched && matched.tilesetUrl.trim() !== entry.url;
      if (!activeIds.has(id) || urlChanged || !matched?.tilesetUrl.trim()) {
        viewer.scene.primitives.remove(entry.tileset);
        tilesetsRef.current.delete(id);
      }
    }

    meshLayers.forEach((m) => {
      const url = m.tilesetUrl.trim();
      if (!url) return;
      const existing = tilesetsRef.current.get(m.id);
      if (existing) {
        existing.tileset.show = m.visible;
        applyTilesetElevationOffset(existing.tileset, m.elevationOffset ?? 0, centerLng, centerLat);
        return;
      }
      if (!m.visible || loadingIdsRef.current.has(m.id)) return;

      loadingIdsRef.current.add(m.id);
      setTilesetLoading(true);

      Cesium.Cesium3DTileset.fromUrl(url)
        .then((tileset) => {
          if (cancelled || !viewerRef.current || viewerRef.current.isDestroyed()) {
            return;
          }
          tileset.show = true;
          applyTilesetElevationOffset(tileset, m.elevationOffset ?? 0, centerLng, centerLat);
          viewerRef.current.scene.primitives.add(tileset);
          tilesetsRef.current.set(m.id, { url, tileset });
          setFailedLayerIds((prev) => {
            if (!prev.has(m.id)) return prev;
            const next = new Set(prev);
            next.delete(m.id);
            return next;
          });
        })
        .catch(() => {
          if (!cancelled) {
            setFailedLayerIds((prev) => {
              const next = new Set(prev);
              next.add(m.id);
              return next;
            });
            message.warning(`Không thể tải 3D Tileset: ${m.name}`);
          }
        })
        .finally(() => {
          loadingIdsRef.current.delete(m.id);
          if (!viewerRef.current?.isDestroyed()) {
            setTilesetLoading(loadingIdsRef.current.size > 0);
          }
        });
    });

    return () => {
      cancelled = true;
    };
  }, [meshLayers, centerLng, centerLat]);

  // Handle 3D scene click picking with ScreenSpaceEventHandler
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    viewer.canvas.style.cursor = measureMode !== 'none' ? 'crosshair' : 'default';
    if (measureMode === 'none') return;

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      if (viewer.isDestroyed()) return;

      let picked: Cesium.Cartesian3 | undefined;
      if (viewer.scene.pickPositionSupported) {
        const candidate = viewer.scene.pickPosition(movement.position);
        if (Cesium.defined(candidate)) {
          const carto = Cesium.Cartographic.fromCartesian(candidate);
          if (carto.height >= -1000 && carto.height <= 100000) {
            picked = candidate;
          }
        }
      }
      if (!picked || !Cesium.defined(picked)) {
        picked = viewer.camera.pickEllipsoid(movement.position, viewer.scene.globe.ellipsoid);
      }
      if (!picked || !Cesium.defined(picked)) return;

      const info = toPickedPointInfo(picked);
      setMeasurePoints((prev) => (measureMode === 'point' ? [info] : [...prev, info]));
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      handler.destroy();
      if (!viewer.isDestroyed()) {
        viewer.canvas.style.cursor = 'default';
      }
    };
  }, [measureMode]);

  // Render red point markers and yellow polyline for 3D measurement
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    for (const entity of measureEntitiesRef.current) {
      viewer.entities.remove(entity);
    }
    measureEntitiesRef.current = [];

    if (measurePoints.length === 0) return;

    const created: Cesium.Entity[] = [];
    for (const pt of measurePoints) {
      created.push(
        viewer.entities.add({
          position: pt.cartesian,
          point: {
            pixelSize: 10,
            color: Cesium.Color.RED,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 2,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
        }),
      );
    }

    if (measurePoints.length >= 2 && measureMode !== 'point') {
      const cartesians = measurePoints.map((p) => p.cartesian);
      const linePositions =
        measureMode === 'areaFlat' && cartesians.length >= 3 ? [...cartesians, cartesians[0]] : cartesians;

      created.push(
        viewer.entities.add({
          polyline: {
            positions: linePositions,
            width: 3,
            material: Cesium.Color.YELLOW,
            arcType: Cesium.ArcType.NONE,
          },
        }),
      );

      if (measureMode === 'areaFlat' && cartesians.length >= 3) {
        created.push(
          viewer.entities.add({
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(cartesians),
              material: Cesium.Color.YELLOW.withAlpha(0.22),
              perPositionHeight: true,
            },
          }),
        );
      }
    }

    measureEntitiesRef.current = created;
  }, [measurePoints, measureMode]);

  // Smooth 60fps flood simulation using CallbackProperty (does not recreate entity on slider drag)
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (floodEntityRef.current) {
      viewer.entities.remove(floodEntityRef.current);
      floodEntityRef.current = null;
    }
    if (floodEnabled) {
      const floodCoords = getFloodBoundingRing(centerLng, centerLat);
      floodEntityRef.current = viewer.entities.add({
        name: 'Mực nước giả lập',
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(floodCoords.flat()),
          height: new Cesium.CallbackProperty(() => waterHeightRef.current, false),
          extrudedHeight: 0,
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString('#38bdf8'),
          material:
            floodMode === 'surface'
              ? Cesium.Color.fromCssColorString('#0288d1').withAlpha(0.55)
              : Cesium.Color.fromCssColorString('#00acc1').withAlpha(0.7),
        },
      });
    }
  }, [floodEnabled, floodMode, centerLng, centerLat]);

  const handleExportFloodKml = () => {
    const ring = getFloodBoundingRing(centerLng, centerLat);
    const closedRing = [...ring, ring[0]];
    const coordinatesText = closedRing.map(([lng, lat]) => `${lng.toFixed(6)},${lat.toFixed(6)},${waterHeight}`).join(' ');

    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Muc nuoc gia lap ${waterHeight}m</name>
    <Placemark>
      <name>Vung ngap ${waterHeight}m</name>
      <Style>
        <PolyStyle>
          <color>80ffaa00</color>
        </PolyStyle>
      </Style>
      <Polygon>
        <extrude>1</extrude>
        <altitudeMode>absolute</altitudeMode>
        <outerBoundaryIs><LinearRing><coordinates>
          ${coordinatesText}
        </coordinates></LinearRing></outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;
    const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gia-lap-nuoc-dang-${waterHeight}m.kml`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('Đã xuất tệp KML mức nước hiện tại.');
  };

  const toggle = (p: Panel3D) => setPanel((prev) => (prev === p ? null : p));

  const startMeasure = (mode: Measure3DMode) => {
    setMeasureMode(mode);
    setMeasurePoints([]);
  };

  const undoLastMeasurePoint = () => {
    setMeasurePoints((prev) => prev.slice(0, -1));
  };

  const clearMeasurePointsOnly = () => {
    setMeasurePoints([]);
  };

  const clearMeasure = () => {
    setMeasureMode('none');
    setMeasurePoints([]);
  };

  const computeMeasureSummary = (): { primary: string; secondary?: string } | null => {
    if (measurePoints.length === 0) return null;
    const last = measurePoints[measurePoints.length - 1];

    if (measureMode === 'point') {
      return {
        primary: `Lon: ${last.lon.toFixed(6)}° · Lat: ${last.lat.toFixed(6)}° · Cao độ: ${last.height.toFixed(2)} m`,
        secondary: `VN-2000 X: ${last.vnX.toFixed(3)} · Y: ${last.vnY.toFixed(3)} · Z: ${last.height.toFixed(2)} m`,
      };
    }

    if (measureMode === 'distance3d' && measurePoints.length >= 2) {
      let dist3d = 0;
      let distFlat = 0;
      for (let i = 0; i < measurePoints.length - 1; i++) {
        const a = measurePoints[i];
        const b = measurePoints[i + 1];
        dist3d += Cesium.Cartesian3.distance(a.cartesian, b.cartesian);
        distFlat += Cesium.Cartesian3.distance(
          Cesium.Cartesian3.fromDegrees(a.lon, a.lat, 0),
          Cesium.Cartesian3.fromDegrees(b.lon, b.lat, 0),
        );
      }
      const deltaH = last.height - measurePoints[0].height;
      return {
        primary: `Khoảng cách nghiêng (3D): ${dist3d.toFixed(2)} m`,
        secondary: `Khoảng cách phẳng: ${distFlat.toFixed(2)} m · Chênh cao ΔH: ${deltaH >= 0 ? '+' : ''}${deltaH.toFixed(2)} m`,
      };
    }

    if (measureMode === 'distanceFlat' && measurePoints.length >= 2) {
      let distFlat = 0;
      for (let i = 0; i < measurePoints.length - 1; i++) {
        const a = measurePoints[i];
        const b = measurePoints[i + 1];
        distFlat += Cesium.Cartesian3.distance(
          Cesium.Cartesian3.fromDegrees(a.lon, a.lat, 0),
          Cesium.Cartesian3.fromDegrees(b.lon, b.lat, 0),
        );
      }
      return {
        primary: `Khoảng cách phẳng: ${distFlat.toFixed(2)} m`,
        secondary: `Số điểm đã chấm: ${measurePoints.length}`,
      };
    }

    if (measureMode === 'areaFlat' && measurePoints.length >= 3) {
      const ring = measurePoints.map((p) => [p.lon, p.lat]);
      const areaM2 = turf.area(turf.polygon([[...ring, ring[0]]]));
      return {
        primary: `Diện tích phẳng: ${areaM2.toFixed(2)} m²`,
        secondary: `${(areaM2 / 10000).toFixed(4)} ha · Số đỉnh: ${measurePoints.length}`,
      };
    }

    return {
      primary: `Đã chấm ${measurePoints.length} điểm — click tiếp trên mô hình 3D`,
      secondary: `Điểm cuối: ${last.lon.toFixed(5)}°, ${last.lat.toFixed(5)}°, H=${last.height.toFixed(2)} m`,
    };
  };

  const measureSummary = computeMeasureSummary();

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
            <Text style={{ color: '#ffffff', fontSize: 13 }}>Đang tải 3D Tileset...</Text>
          </div>
        </div>
      )}

      <div className="map-floating-toolbar">
        <Tooltip placement="left" title="Đặt lại góc nhìn 3D">
          <button
            className="map-tool-btn"
            onClick={() =>
              viewerRef.current?.camera.flyTo({
                destination: Cesium.Cartesian3.fromDegrees(centerLng, centerLat - 0.0025, 280),
                orientation: { heading: 0, pitch: Cesium.Math.toRadians(-38), roll: 0 },
              })
            }
          >
            <ReloadOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Các lớp 3D Mesh">
          <button className={`map-tool-btn ${panel === 'mesh' ? 'active' : ''}`} onClick={() => toggle('mesh')}>
            <AppstoreOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Bản vẽ kỹ thuật trên 3D">
          <button className={`map-tool-btn ${panel === 'cad' ? 'active' : ''}`} onClick={() => toggle('cad')}>
            <FileTextOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Hiệu chỉnh độ cao">
          <button className={`map-tool-btn ${panel === 'elevation' ? 'active' : ''}`} onClick={() => toggle('elevation')}>
            <VerticalAlignMiddleOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Đo đạc 3D">
          <button className={`map-tool-btn ${panel === 'measure' ? 'active' : ''}`} onClick={() => toggle('measure')}>
            <ColumnWidthOutlined />
          </button>
        </Tooltip>
        <Tooltip placement="left" title="Giả lập nước dâng">
          <button className={`map-tool-btn ${panel === 'flood' ? 'active' : ''}`} onClick={() => toggle('flood')}>
            <CloudOutlined />
          </button>
        </Tooltip>
      </div>

      {panel && (
        <div className="map-floating-panel" style={{ padding: 16 }}>
          {panel === 'mesh' && (
            <>
              <Text strong>Các lớp 3D Mesh ({meshLayers.length})</Text>
              <Divider style={{ margin: '10px 0' }} />
              <List
                size="small"
                dataSource={meshLayers}
                renderItem={(m) => {
                  const hasUrl = Boolean(m.tilesetUrl.trim());
                  const hasFailed = failedLayerIds.has(m.id);
                  return (
                    <List.Item style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <Checkbox
                        checked={m.visible}
                        onChange={(e) =>
                          setMeshLayers((prev) => prev.map((x) => (x.id === m.id ? { ...x, visible: e.target.checked } : x)))
                        }
                      >
                        <Text style={{ fontSize: 12 }}>{m.name}</Text>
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

          {panel === 'cad' && (
            <>
              <Text strong>Các lớp bản vẽ kỹ thuật (3D)</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Space direction="vertical" style={{ width: '100%' }}>
                <Text type="secondary" style={{ fontSize: 12 }}>Chế độ chiếu dọc:</Text>
                <Radio.Group value={cadProjection} onChange={(e) => setCadProjection(e.target.value)}>
                  <Radio.Button value="flat">Mặt phẳng</Radio.Button>
                  <Radio.Button value="drape">Bám mesh</Radio.Button>
                </Radio.Group>
                <Text type="secondary" style={{ fontSize: 12 }}>Bù độ cao (m):</Text>
                <InputNumber value={cadHeightOffset} onChange={(v) => setCadHeightOffset(Number(v ?? 0))} style={{ width: '100%' }} />
              </Space>
            </>
          )}

          {panel === 'elevation' && (
            <>
              <Text strong>Hiệu chỉnh độ cao</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Button block type="primary" danger onClick={() => message.info('Click vào một điểm trên mô hình 3D để hiệu chỉnh cao độ.')}>
                Chọn điểm hiệu chỉnh
              </Button>
            </>
          )}

          {panel === 'measure' && (
            <>
              <Text strong>Đo đạc 3D</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Space direction="vertical" style={{ width: '100%' }}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>
                  {measureMode === 'none'
                    ? 'Chọn một chế độ đo bên dưới, sau đó click trực tiếp lên mô hình 3D hoặc địa hình để chấm điểm.'
                    : 'Đang bật chế độ đo: click lên mô hình 3D để thêm điểm. Có thể lùi điểm hoặc xóa điểm đo để đo lại.'}
                </Text>
                <Button
                  block
                  size="small"
                  type={measureMode === 'point' ? 'primary' : 'default'}
                  danger={measureMode === 'point'}
                  onClick={() => startMeasure('point')}
                >
                  Chấm điểm 3D
                </Button>
                <Button
                  block
                  size="small"
                  type={measureMode === 'distance3d' ? 'primary' : 'default'}
                  danger={measureMode === 'distance3d'}
                  onClick={() => startMeasure('distance3d')}
                >
                  Khoảng cách nghiêng (3D)
                </Button>
                <Button
                  block
                  size="small"
                  type={measureMode === 'distanceFlat' ? 'primary' : 'default'}
                  danger={measureMode === 'distanceFlat'}
                  onClick={() => startMeasure('distanceFlat')}
                >
                  Khoảng cách phẳng
                </Button>
                <Button
                  block
                  size="small"
                  type={measureMode === 'areaFlat' ? 'primary' : 'default'}
                  danger={measureMode === 'areaFlat'}
                  onClick={() => startMeasure('areaFlat')}
                >
                  Diện tích phẳng
                </Button>
                {measureMode !== 'none' && (
                  <>
                    <Space style={{ width: '100%' }} size={6}>
                      <Button
                        size="small"
                        icon={<RollbackOutlined />}
                        disabled={measurePoints.length === 0}
                        onClick={undoLastMeasurePoint}
                        style={{ flex: 1 }}
                      >
                        Lùi 1 điểm
                      </Button>
                      <Button
                        size="small"
                        icon={<DeleteOutlined />}
                        disabled={measurePoints.length === 0}
                        onClick={clearMeasurePointsOnly}
                        style={{ flex: 1 }}
                      >
                        Xóa điểm đo
                      </Button>
                    </Space>
                    <Button block size="small" type="text" danger onClick={clearMeasure}>
                      Tắt chế độ đo 3D
                    </Button>
                  </>
                )}

                {measureSummary && (
                  <div
                    style={{
                      marginTop: 6,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: '#fff1f2',
                      border: '1px solid #fecdd3',
                    }}
                  >
                    <Text strong style={{ display: 'block', fontSize: 12, color: '#be123c' }}>
                      {measureSummary.primary}
                    </Text>
                    {measureSummary.secondary && (
                      <Text type="secondary" style={{ display: 'block', fontSize: 11, marginTop: 2 }}>
                        {measureSummary.secondary}
                      </Text>
                    )}
                    {measurePoints.length > 0 && (
                      <Text type="secondary" style={{ display: 'block', fontSize: 11, marginTop: 2 }}>
                        ECEF (X, Y, Z): {measurePoints[measurePoints.length - 1].cartesian.x.toFixed(1)},{' '}
                        {measurePoints[measurePoints.length - 1].cartesian.y.toFixed(1)},{' '}
                        {measurePoints[measurePoints.length - 1].cartesian.z.toFixed(1)}
                      </Text>
                    )}
                  </div>
                )}
              </Space>
            </>
          )}

          {panel === 'flood' && (
            <>
              <Text strong>Giả lập nước dâng</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Space direction="vertical" style={{ width: '100%' }} size={12}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Kích hoạt giả lập</Text>
                  <Switch checked={floodEnabled} onChange={setFloodEnabled} />
                </div>
                <Radio.Group value={floodMode} onChange={(e) => setFloodMode(e.target.value)}>
                  <Radio.Button value="surface">Bề mặt nước</Radio.Button>
                  <Radio.Button value="elevation">Màu theo độ cao</Radio.Button>
                </Radio.Group>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>Mực nước (m): <strong>{waterHeight.toFixed(1)} m</strong></Text>
                  <Slider
                    min={0}
                    max={25}
                    step={0.5}
                    value={waterHeight}
                    onChange={(val) => {
                      waterHeightRef.current = val;
                      setWaterHeight(val);
                    }}
                  />
                </div>
                <Button type="primary" danger block icon={<DownloadOutlined />} onClick={handleExportFloodKml}>
                  Tạo bản vẽ mức nước hiện tại (KML)
                </Button>
              </Space>
            </>
          )}
        </div>
      )}

      <div className="map-status-bar">
        <Tag color="red" style={{ margin: 0 }}>CESIUM 3D MESH</Tag>
        <span>Kinh tuyến trục: {project.meridian}</span>
        {measureSummary && (
          <Tag color="gold" style={{ margin: 0 }}>
            {measureSummary.primary}
          </Tag>
        )}
      </div>
    </div>
  );
};
