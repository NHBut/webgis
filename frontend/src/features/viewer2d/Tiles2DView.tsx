import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import * as turf from '@turf/turf';
import {
  Avatar,
  Button,
  Checkbox,
  Divider,
  Input,
  List,
  Modal,
  Radio,
  Slider,
  Space,
  Switch,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  AimOutlined,
  CameraOutlined,
  ColumnWidthOutlined,
  EditOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  GlobalOutlined,
  AppstoreOutlined,
  MinusOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SettingOutlined,
  SplitCellsOutlined,
  SyncOutlined,
  TeamOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from '@ant-design/icons';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../core/api/client';
import type { CadastralFeature, CadastralLayerDef, ParcelOwner, Vr360Pin } from '../../core/types';
import { vn2000ToWgs84, wgs84ToVn2000 } from '../../core/utils/vn2000';
import { useProjectRealtime } from '../../core/realtime/useProjectRealtime';
import { useAuth } from '../auth/AuthContext';
import type { WorkspaceOutletContext } from '../projects/ProjectWorkspaceLayout';
import { CadastralEditorOverlay, type DrawTool } from '../cad-editor/CadastralEditorOverlay';

const { Text } = Typography;

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeColor(color: string | undefined): string {
  if (color && /^#[0-9a-fA-F]{3,8}$/.test(color)) return color;
  if (color && /^(rgb|hsl)a?\([\d\s.,%]+\)$/.test(color)) return color;
  return '#3b82f6';
}

type ActivePanel =
  | null
  | 'search'
  | 'ortho'
  | 'cad'
  | 'compare'
  | 'measure'
  | 'location'
  | 'owners'
  | 'settings'
  | 'basemap';

const BASEMAPS: Record<string, { label: string; url: string }> = {
  none: { label: 'Không có', url: '' },
  streets: { label: 'Đường phố', url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}' },
  satellite: { label: 'Vệ tinh', url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}' },
  terrain: { label: 'Địa hình', url: 'https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}' },
};

const Vr360PanoramaViewer: React.FC<{ pin: Vr360Pin }> = ({ pin }) => {
  const [panX, setPanX] = useState(0);
  const [tiltPct, setTiltPct] = useState(50);
  const [zoom, setZoom] = useState(1.35);
  const [isDragging, setIsDragging] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; tiltPct: number } | null>(null);

  useEffect(() => {
    setPanX(0);
    setTiltPct(50);
    setZoom(1.35);
    setAutoRotate(false);
    setIsDragging(false);
    dragStartRef.current = null;
  }, [pin.id, pin.panoramaUrl]);

  useEffect(() => {
    if (!autoRotate || isDragging) return;
    let rafId = 0;
    const step = () => {
      setPanX((prev) => prev - 0.6);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [autoRotate, isDragging]);

  const startDrag = (clientX: number, clientY: number) => {
    setIsDragging(true);
    dragStartRef.current = { x: clientX, y: clientY, panX, tiltPct };
  };

  const moveDrag = (clientX: number, clientY: number) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;
    setPanX(dragStartRef.current.panX + dx);
    setTiltPct(Math.max(0, Math.min(100, dragStartRef.current.tiltPct - dy * 0.2)));
  };

  const endDrag = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const headingDeg = ((Math.round(-panX / 3) % 360) + 360) % 360;

  return (
    <div
      role="region"
      aria-label={`VR360 ${pin.title}`}
      onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
      onMouseMove={(e) => moveDrag(e.clientX, e.clientY)}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (t) startDrag(t.clientX, t.clientY);
      }}
      onTouchMove={(e) => {
        const t = e.touches[0];
        if (t) moveDrag(t.clientX, t.clientY);
      }}
      onTouchEnd={endDrag}
      onWheel={(e) => {
        e.preventDefault();
        setZoom((z) => Number(Math.max(1, Math.min(3, z + (e.deltaY < 0 ? 0.15 : -0.15))).toFixed(2)));
      }}
      style={{
        position: 'relative',
        width: '100%',
        height: 440,
        borderRadius: 8,
        overflow: 'hidden',
        cursor: isDragging ? 'grabbing' : 'grab',
        userSelect: 'none',
        backgroundColor: '#0f172a',
        backgroundImage: `url("${pin.panoramaUrl}")`,
        backgroundRepeat: 'repeat-x',
        backgroundSize: `auto ${Math.round(zoom * 100)}%`,
        backgroundPosition: `${panX}px ${tiltPct}%`,
      }}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          background: 'rgba(15, 23, 42, 0.78)',
          color: '#f8fafc',
          padding: '4px 10px',
          borderRadius: 6,
          fontSize: 12,
          backdropFilter: 'blur(4px)',
        }}
      >
        360° VR · Góc {headingDeg}° · Zoom {zoom.toFixed(1)}x
      </div>

      <Space
        size={6}
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          background: 'rgba(15, 23, 42, 0.78)',
          padding: 4,
          borderRadius: 8,
          backdropFilter: 'blur(4px)',
        }}
      >
        <Tooltip title="Phóng to">
          <Button
            size="small"
            type="text"
            style={{ color: '#fff' }}
            icon={<ZoomInOutlined />}
            onClick={() => setZoom((z) => Number(Math.min(3, z + 0.25).toFixed(2)))}
          />
        </Tooltip>
        <Tooltip title="Thu nhỏ">
          <Button
            size="small"
            type="text"
            style={{ color: '#fff' }}
            icon={<ZoomOutOutlined />}
            onClick={() => setZoom((z) => Number(Math.max(1, z - 0.25).toFixed(2)))}
          />
        </Tooltip>
        <Tooltip title={autoRotate ? 'Dừng tự xoay' : 'Tự xoay 360°'}>
          <Button
            size="small"
            type={autoRotate ? 'primary' : 'text'}
            danger={autoRotate}
            style={{ color: '#fff' }}
            icon={<SyncOutlined spin={autoRotate} />}
            onClick={() => setAutoRotate((v) => !v)}
          />
        </Tooltip>
        <Tooltip title="Đặt lại góc nhìn">
          <Button
            size="small"
            type="text"
            style={{ color: '#fff' }}
            icon={<ReloadOutlined />}
            onClick={() => {
              setPanX(0);
              setTiltPct(50);
              setZoom(1.35);
              setAutoRotate(false);
            }}
          />
        </Tooltip>
      </Space>

      <div
        style={{
          position: 'absolute',
          bottom: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(15, 23, 42, 0.72)',
          color: '#e2e8f0',
          padding: '4px 12px',
          borderRadius: 999,
          fontSize: 12,
          pointerEvents: 'none',
        }}
      >
        Kéo chuột để xoay 360° · Cuộn chuột để thu phóng
      </div>
    </div>
  );
};

interface FloatingMapToolButtonProps {
  title: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}

const FloatingMapToolButton: React.FC<FloatingMapToolButtonProps> = ({
  title,
  icon,
  active = false,
  onClick,
}) => {
  const [hovered, setHovered] = useState(false);

  return (
    <Tooltip placement="left" title={title}>
      <button
        type="button"
        aria-label={title}
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          fontSize: 15,
          border: active
            ? '1px solid #d9232e'
            : hovered
              ? '1px solid rgba(217, 35, 46, 0.35)'
              : '1px solid rgba(226, 232, 240, 0.9)',
          background: active
            ? 'linear-gradient(135deg, #e11d48 0%, #d9232e 100%)'
            : hovered
              ? '#fff1f2'
              : 'rgba(255, 255, 255, 0.92)',
          color: active ? '#ffffff' : hovered ? '#d9232e' : '#334155',
          boxShadow: active
            ? '0 3px 10px rgba(217, 35, 46, 0.36)'
            : hovered
              ? '0 4px 12px rgba(217, 35, 46, 0.14)'
              : '0 2px 6px rgba(15, 23, 42, 0.08)',
          transition: 'all 0.16s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        {icon}
      </button>
    </Tooltip>
  );
};

export const Tiles2DView: React.FC = () => {
  const { project, camera, setCamera } = useOutletContext<WorkspaceOutletContext>();
  const { user } = useAuth();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const basemapLayerRef = useRef<L.TileLayer | null>(null);
  const orthoLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const featureLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const vrLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const measureLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const remoteCursorLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [basemap, setBasemap] = useState<string>('satellite');
  const [showVr360, setShowVr360] = useState(true);
  const [showCad, setShowCad] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);

  const [cursorVn2000, setCursorVn2000] = useState(() => wgs84ToVn2000(camera.lng, camera.lat));
  const [zoomLevel, setZoomLevel] = useState(camera.zoom);

  // Layers & Data
  const [orthoStates, setOrthoStates] = useState(() => project.orthoLayers);
  const [cadStates, setCadStates] = useState(() => project.cadLayers);
  const [cadastralLayers, setCadastralLayers] = useState<CadastralLayerDef[]>([]);
  const [visibleLayerIds, setVisibleLayerIds] = useState<Set<number>>(() => new Set(Array.from({ length: 63 }, (_, i) => i + 1)));
  const [lockedLayerIds, setLockedLayerIds] = useState<Set<number>>(() => new Set());
  const [snapVertex, setSnapVertex] = useState<boolean>(true);
  const [features, setFeatures] = useState<CadastralFeature[]>([]);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const selectedFeatureIdRef = useRef<string | null>(null);
  selectedFeatureIdRef.current = selectedFeatureId;
  const [activeLayerId, setActiveLayerId] = useState<number>(10);
  const [drawTool, setDrawTool] = useState<DrawTool>('select');
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
  const [hoverPoint, setHoverPoint] = useState<[number, number] | null>(null);
  const [snappedPoint, setSnappedPoint] = useState<[number, number] | null>(null);

  // Measure
  const [measureMode, setMeasureMode] = useState<'none' | 'line' | 'polygon'>('none');
  const [measurePoints, setMeasurePoints] = useState<[number, number][]>([]);
  const [measureResult, setMeasureResult] = useState<string>('');

  // Compare
  const [compareMode, setCompareMode] = useState<'swipe' | 'spyglass' | 'sync'>('swipe');
  const [swipePercent, setSwipePercent] = useState(50);

  // Owners quick list & VR360 modal
  const [owners, setOwners] = useState<ParcelOwner[]>([]);
  const [activeVrPin, setActiveVrPin] = useState<Vr360Pin | null>(null);

  // Search & Find Location
  const [attrQuery, setAttrQuery] = useState('');
  const [jumpX, setJumpX] = useState('');
  const [jumpY, setJumpY] = useState('');

  const mergeFeature = useCallback((feat: CadastralFeature) => {
    setFeatures((prev) => {
      const exists = prev.some((f) => f.id === feat.id);
      return exists ? prev.map((f) => (f.id === feat.id ? feat : f)) : [...prev, feat];
    });
  }, []);

  const handleRealtimeFeatureUpdated = useCallback((feat: CadastralFeature) => {
    setFeatures((prev) => prev.map((f) => (f.id === feat.id ? feat : f)));
  }, []);

  const handleRealtimeFeatureDeleted = useCallback(({ id }: { id: string }) => {
    setFeatures((prev) => prev.filter((f) => f.id !== id));
    setSelectedFeatureId((prev) => (prev === id ? null : prev));
  }, []);

  const handleLockDenied = useCallback((payload: { featureId: string; lockedBy: string }) => {
    if (selectedFeatureIdRef.current === payload.featureId) {
      setSelectedFeatureId(null);
      message.warning(`Đối tượng đang được chỉnh sửa bởi ${payload.lockedBy}`);
    }
  }, []);

  const {
    onlineUsers,
    remoteCursors,
    featureLocks,
    mySocketId,
    emitCursor,
    acquireLock,
    releaseLock,
  } = useProjectRealtime({
    projectId: project.id,
    userId: user?.id ?? 'anonymous',
    fullName: user?.fullName ?? user?.username ?? 'Biên tập viên',
    onFeatureCreated: mergeFeature,
    onFeatureUpdated: handleRealtimeFeatureUpdated,
    onFeatureDeleted: handleRealtimeFeatureDeleted,
    onLockDenied: handleLockDenied,
  });

  const emitCursorRef = useRef(emitCursor);
  emitCursorRef.current = emitCursor;

  const prevSelectedFeatureIdRef = useRef<string | null>(null);

  useEffect(() => {
    const prevId = prevSelectedFeatureIdRef.current;
    if (prevId && prevId !== selectedFeatureId) {
      releaseLock(prevId);
    }
    if (editorOpen && selectedFeatureId && selectedFeatureId !== prevId) {
      acquireLock(selectedFeatureId);
    }
    prevSelectedFeatureIdRef.current = selectedFeatureId;
  }, [editorOpen, selectedFeatureId, acquireLock, releaseLock]);

  useEffect(() => {
    if (!editorOpen) {
      setSelectedFeatureId(null);
      setDraftPoints([]);
      setHoverPoint(null);
      setSnappedPoint(null);
    }
  }, [editorOpen]);

  useEffect(() => {
    if (editorOpen && mySocketId && selectedFeatureIdRef.current) {
      acquireLock(selectedFeatureIdRef.current);
    }
  }, [editorOpen, mySocketId, acquireLock]);

  useEffect(() => {
    if (!selectedFeatureId || !mySocketId) return;
    const lock = featureLocks[selectedFeatureId];
    if (lock && lock.socketId !== mySocketId) {
      message.warning(`Đối tượng đang được chỉnh sửa bởi ${lock.fullName}`);
      setSelectedFeatureId(null);
    }
  }, [featureLocks, selectedFeatureId, mySocketId]);

  useEffect(() => {
    return () => {
      if (prevSelectedFeatureIdRef.current) {
        releaseLock(prevSelectedFeatureIdRef.current);
      }
    };
  }, [releaseLock]);

  const handleSelectFeature = (id: string | null) => {
    if (!id) {
      setSelectedFeatureId(null);
      return;
    }
    const target = features.find((item) => item.id === id);
    if (target && lockedLayerIds.has(target.layerId)) {
      message.warning('Lớp này đang bị khóa');
      return;
    }
    const lock = featureLocks[id];
    if (lock && lock.socketId !== mySocketId) {
      message.warning(`Đối tượng đang được chỉnh sửa bởi ${lock.fullName}`);
      return;
    }
    setSelectedFeatureId(id);
  };

  const handleChangeActiveLayer = (id: number) => {
    setActiveLayerId(id);
    setVisibleLayerIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleToggleLayerLock = (id: number) => {
    setLockedLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        const currentSelected = features.find((f) => f.id === selectedFeatureIdRef.current);
        if (currentSelected && currentSelected.layerId === id) {
          setSelectedFeatureId(null);
        }
      }
      return next;
    });
  };

  // Load 63 layers, features, and owners
  useEffect(() => {
    api.get<{ items: CadastralLayerDef[] }>('/cadastral-layers').then((r) => setCadastralLayers(r.data.items));
    api.get<{ items: CadastralFeature[] }>(`/projects/${project.id}/features`).then((r) => setFeatures(r.data.items));
    api.get<{ items: ParcelOwner[] }>('/parcel-owners', { params: { projectId: project.id } }).then((r) => setOwners(r.data.items));
  }, [project.id]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [camera.lat, camera.lng],
      zoom: camera.zoom,
      zoomControl: false,
      attributionControl: false,
    });

    orthoLayerGroupRef.current = L.layerGroup().addTo(map);
    featureLayerGroupRef.current = L.layerGroup().addTo(map);
    vrLayerGroupRef.current = L.layerGroup().addTo(map);
    measureLayerGroupRef.current = L.layerGroup().addTo(map);
    remoteCursorLayerGroupRef.current = L.layerGroup().addTo(map);

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setCursorVn2000(wgs84ToVn2000(e.latlng.lng, e.latlng.lat));
      emitCursorRef.current(e.latlng.lat, e.latlng.lng);
    });

    map.on('moveend', () => {
      const c = map.getCenter();
      const z = map.getZoom();
      setZoomLevel(z);
      setCamera({ lat: c.lat, lng: c.lng, zoom: z });
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update Basemap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (basemapLayerRef.current) {
      map.removeLayer(basemapLayerRef.current);
      basemapLayerRef.current = null;
    }
    const cfg = BASEMAPS[basemap];
    if (cfg?.url) {
      basemapLayerRef.current = L.tileLayer(cfg.url, { maxZoom: 21 }).addTo(map);
      basemapLayerRef.current.bringToBack();
    }
  }, [basemap]);

  // Sync local ortho/cad layer visibility list when project data refreshes
  useEffect(() => {
    setOrthoStates((prev) => {
      const prevMap = new Map(prev.map((p) => [p.id, p]));
      return project.orthoLayers.map((o) => {
        const existing = prevMap.get(o.id);
        return existing ? { ...o, visible: existing.visible, opacity: existing.opacity } : o;
      });
    });
  }, [project.orthoLayers]);

  useEffect(() => {
    setCadStates((prev) => {
      const prevMap = new Map(prev.map((p) => [p.id, p]));
      return project.cadLayers.map((c) => {
        const existing = prevMap.get(c.id);
        return existing ? { ...c, visible: existing.visible } : c;
      });
    });
  }, [project.cadLayers]);

  // Update Ortho layers
  useEffect(() => {
    const group = orthoLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    for (const o of orthoStates) {
      if (o.visible && o.tileUrl) {
        L.tileLayer(o.tileUrl, { opacity: o.opacity, maxZoom: 21 }).addTo(group);
      }
    }
  }, [orthoStates]);

  // Apply real CSS clipPath swipe compare on the first ortho tile layer container
  useEffect(() => {
    const map = mapRef.current;
    const group = orthoLayerGroupRef.current;
    if (!map || !group) return;

    const resetClipPaths = () => {
      group.getLayers().forEach((layer) => {
        const container = (layer as L.TileLayer).getContainer?.();
        if (container) container.style.clipPath = '';
      });
    };

    const applySwipeClip = () => {
      const layers = group.getLayers();
      layers.forEach((layer, idx) => {
        const container = (layer as L.TileLayer).getContainer?.();
        if (!container) return;
        if (idx === 0 && activePanel === 'compare' && compareMode === 'swipe') {
          const nw = map.containerPointToLayerPoint([0, 0]);
          const se = map.containerPointToLayerPoint(map.getSize());
          const clipX = nw.x + (se.x - nw.x) * (swipePercent / 100);
          const width = container.offsetWidth;
          const height = container.offsetHeight;
          container.style.clipPath = `inset(${nw.y}px ${width - clipX}px ${height - se.y}px ${nw.x}px)`;
        } else {
          container.style.clipPath = '';
        }
      });
    };

    applySwipeClip();

    if (activePanel === 'compare' && compareMode === 'swipe') {
      map.on('move', applySwipeClip);
      map.on('zoom', applySwipeClip);
      map.on('resize', applySwipeClip);
      return () => {
        map.off('move', applySwipeClip);
        map.off('zoom', applySwipeClip);
        map.off('resize', applySwipeClip);
        resetClipPaths();
      };
    }

    return () => {
      resetClipPaths();
    };
  }, [activePanel, compareMode, swipePercent, orthoStates]);

  // Render Cadastral Features
  useEffect(() => {
    const group = featureLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showCad) return;

    const layerColorMap = new Map(cadastralLayers.map((l) => [l.id, l.color]));

    for (const f of features) {
      if (!visibleLayerIds.has(f.layerId)) continue;
      const color = layerColorMap.get(f.layerId) ?? '#1976d2';
      const isSelected = f.id === selectedFeatureId;
      const lock = featureLocks[f.id];
      const isLockedByOther = Boolean(lock && lock.socketId !== mySocketId);
      const isLayerLocked = lockedLayerIds.has(f.layerId);

      const handleFeatureClick = () => {
        if (!editorOpen || drawTool !== 'select') {
          return;
        }
        if (isLayerLocked) {
          message.warning('Lớp này đang bị khóa');
          return;
        }
        if (isLockedByOther && lock) {
          message.warning(`Đối tượng đang được chỉnh sửa bởi ${lock.fullName}`);
          return;
        }
        handleSelectFeature(f.id);
      };

      if (f.geometryType === 'Polygon' && Array.isArray(f.coordinates?.[0])) {
        const latlngs = f.coordinates[0].map((c: [number, number]) => [c[1], c[0]] as [number, number]);
        const poly = L.polygon(latlngs, {
          color: isLockedByOther ? '#9333ea' : isSelected ? '#ff1744' : color,
          weight: isLockedByOther || isSelected ? 3 : 2,
          dashArray: isLockedByOther ? '6 4' : undefined,
          fillColor: isLockedByOther ? '#9333ea' : undefined,
          fillOpacity: isLockedByOther ? 0.22 : isSelected ? 0.32 : 0.16,
        }).addTo(group);

        if (f.properties.nhanHienThi) {
          poly.bindTooltip(f.properties.nhanHienThi, { permanent: true, direction: 'center', className: 'parcel-label' });
        } else if (isLockedByOther && lock) {
          poly.bindTooltip(`Đang khóa bởi ${lock.fullName}`);
        }
        poly.on('click', handleFeatureClick);
      } else if (f.geometryType === 'LineString' && Array.isArray(f.coordinates)) {
        const latlngs = f.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]);
        const line = L.polyline(latlngs, {
          color: isLockedByOther ? '#9333ea' : isSelected ? '#ff1744' : color,
          weight: isLockedByOther ? 4 : 3,
          dashArray: isLockedByOther ? '6 4' : undefined,
        }).addTo(group);
        if (isLockedByOther && lock) {
          line.bindTooltip(`Đang khóa bởi ${lock.fullName}`);
        }
        line.on('click', handleFeatureClick);
      } else if (f.geometryType === 'Point' && Array.isArray(f.coordinates)) {
        const pt = L.circleMarker([f.coordinates[1], f.coordinates[0]], {
          radius: isLockedByOther || isSelected ? 8 : 6,
          color: isLockedByOther ? '#9333ea' : '#ffffff',
          weight: isLockedByOther ? 3 : 2,
          dashArray: isLockedByOther ? '4 3' : undefined,
          fillColor: isLockedByOther ? '#c084fc' : isSelected ? '#ff1744' : color,
          fillOpacity: 0.95,
        }).addTo(group);
        if (isLockedByOther && lock) {
          pt.bindTooltip(`Đang khóa bởi ${lock.fullName}`);
        }
        pt.on('click', handleFeatureClick);
      }

      // Draggable vertex handles when editing selected polygon/line in select mode
      if (editorOpen && isSelected && !isLockedByOther && !isLayerLocked && drawTool === 'select' && (f.geometryType === 'Polygon' || f.geometryType === 'LineString')) {
        const ring: [number, number][] = f.geometryType === 'Polygon' ? f.coordinates[0].slice(0, -1) : f.coordinates;
        ring.forEach((coord, idx) => {
          const handle = L.marker([coord[1], coord[0]], {
            draggable: true,
            icon: L.divIcon({
              className: 'cad-vertex-handle',
              html: `<div style="width:12px;height:12px;background:#fff;border:2px solid #d9232e;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,0.4);cursor:move;"></div>`,
              iconSize: [12, 12],
              iconAnchor: [6, 6],
            }),
          }).addTo(group);
          handle.on('dragend', async () => {
            const ll = handle.getLatLng();
            if (f.geometryType === 'Polygon') {
              const updatedRing = ring.map((c, i) => (i === idx ? ([ll.lng, ll.lat] as [number, number]) : c));
              const closedRing = [...updatedRing, updatedRing[0]];
              const areaM2 = turf.area(turf.polygon([closedRing]));
              const perimeterM = turf.length(turf.lineString(closedRing), { units: 'meters' });
              await handleUpdateFeature({
                ...f,
                coordinates: [closedRing],
                properties: { ...f.properties, areaM2, perimeterM, nhanHienThi: f.properties.soThua ? `${f.properties.soThua} / ${areaM2.toFixed(1)} m²` : `${areaM2.toFixed(1)} m²` },
              });
            } else {
              const updatedLine = ring.map((c, i) => (i === idx ? ([ll.lng, ll.lat] as [number, number]) : c));
              const perimeterM = turf.length(turf.lineString(updatedLine), { units: 'meters' });
              await handleUpdateFeature({
                ...f,
                coordinates: updatedLine,
                properties: { ...f.properties, perimeterM, nhanHienThi: `${perimeterM.toFixed(1)} m` },
              });
            }
          });
        });
      }
    }
  }, [features, visibleLayerIds, lockedLayerIds, selectedFeatureId, showCad, cadastralLayers, editorOpen, drawTool, featureLocks, mySocketId]);

  // Render Remote Collaborator Cursors
  useEffect(() => {
    const group = remoteCursorLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const cursor of Object.values(remoteCursors)) {
      if (!cursor || cursor.socketId === mySocketId) continue;
      if (!Number.isFinite(cursor.lat) || !Number.isFinite(cursor.lng)) continue;

      const safeColor = sanitizeColor(cursor.color);
      const safeName = escapeHtml(cursor.fullName || 'Biên tập viên');
      const icon = L.divIcon({
        className: 'remote-collaborator-cursor',
        html: `<div style="position:relative;pointer-events:none;"><div style="width:12px;height:12px;border-radius:50%;background:${safeColor};border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.45);"></div><div style="position:absolute;left:14px;top:-3px;background:${safeColor};color:#ffffff;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.32);border:1px solid rgba(255,255,255,0.45);line-height:1.3;">${safeName}</div></div>`,
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });

      L.marker([cursor.lat, cursor.lng], {
        icon,
        interactive: false,
        zIndexOffset: 1000,
      }).addTo(group);
    }
  }, [remoteCursors, mySocketId]);

  // Render VR360 Pins
  useEffect(() => {
    const group = vrLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showVr360) return;

    for (const pin of project.vr360Pins) {
      const marker = L.circleMarker([pin.lat, pin.lng], {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: '#00bfa5',
        fillOpacity: 0.95,
      }).addTo(group);
      marker.bindTooltip(`360° ${pin.title}`);
      marker.on('click', () => setActiveVrPin(pin));
    }
  }, [project.vr360Pins, showVr360]);

  useEffect(() => {
    if (!snapVertex) {
      setSnappedPoint(null);
    }
  }, [snapVertex]);

  // Snap helper: snaps cursor to nearest existing vertex within 12px
  const snapCoordinate = (map: L.Map, latlng: L.LatLng): { pt: [number, number]; snapped: boolean } => {
    if (!snapVertex) {
      return { pt: [latlng.lng, latlng.lat], snapped: false };
    }
    const cursorPx = map.latLngToContainerPoint(latlng);
    let bestPt: [number, number] | null = null;
    let bestDist = 12;

    for (const f of features) {
      if (!visibleLayerIds.has(f.layerId)) continue;
      let pts: [number, number][] = [];
      if (f.geometryType === 'Polygon' && Array.isArray(f.coordinates?.[0])) pts = f.coordinates[0];
      else if (f.geometryType === 'LineString' && Array.isArray(f.coordinates)) pts = f.coordinates;
      else if (f.geometryType === 'Point' && Array.isArray(f.coordinates)) pts = [f.coordinates as [number, number]];

      for (const c of pts) {
        const px = map.latLngToContainerPoint([c[1], c[0]]);
        const d = cursorPx.distanceTo(px);
        if (d < bestDist) {
          bestDist = d;
          bestPt = [c[0], c[1]];
        }
      }
    }
    return bestPt ? { pt: bestPt, snapped: true } : { pt: [latlng.lng, latlng.lat], snapped: false };
  };

  const finishDraftDrawing = async (pointsToSave: [number, number][]) => {
    if (!editorOpen) return;
    const dedupedPoints = pointsToSave.filter(
      (pt, idx) => idx === 0 || pt[0] !== pointsToSave[idx - 1][0] || pt[1] !== pointsToSave[idx - 1][1],
    );
    if (drawTool === 'line' && dedupedPoints.length < 2) {
      message.warning('Cần ít nhất 2 điểm để tạo đường.');
      return;
    }
    if (drawTool === 'polygon' && dedupedPoints.length < 3) {
      message.warning('Cần ít nhất 3 điểm để tạo vùng thửa.');
      return;
    }
    const isPoly = drawTool === 'polygon';
    const ring: [number, number][] = [...dedupedPoints, dedupedPoints[0]];
    const coords = isPoly ? [ring] : dedupedPoints;
    const areaM2 = isPoly ? turf.area(turf.polygon([ring])) : 0;
    const perimeterM = isPoly
      ? turf.length(turf.lineString(ring), { units: 'meters' })
      : turf.length(turf.lineString(dedupedPoints), { units: 'meters' });

    const res = await api.post<CadastralFeature>(`/projects/${project.id}/features`, {
      layerId: activeLayerId,
      groupName: `Nhóm ${features.length + 81}`,
      geometryType: isPoly ? 'Polygon' : 'LineString',
      coordinates: coords,
      source: 'drawn',
      properties: {
        areaM2,
        perimeterM,
        nhanHienThi: isPoly ? `${areaM2.toFixed(1)} m²` : `${perimeterM.toFixed(1)} m`,
      },
    });
    mergeFeature(res.data);
    setSelectedFeatureId(res.data.id);
    setDraftPoints([]);
    setHoverPoint(null);
    message.success(isPoly ? `Đã tạo vùng thửa (${areaM2.toFixed(1)} m²).` : `Đã tạo đường (${perimeterM.toFixed(1)} m).`);
  };

  // Disable doubleClickZoom & set crosshair cursor while drawing/measuring
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const isDrawing = (editorOpen && drawTool !== 'select') || measureMode !== 'none';
    if (isDrawing) {
      map.doubleClickZoom.disable();
      map.getContainer().style.cursor = 'crosshair';
    } else {
      map.doubleClickZoom.enable();
      map.getContainer().style.cursor = '';
      setHoverPoint(null);
      setSnappedPoint(null);
    }
  }, [editorOpen, drawTool, measureMode]);

  // Keyboard shortcuts while drawing: Enter = finish, Esc = cancel, Backspace = undo last point
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!editorOpen || drawTool === 'select') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setDraftPoints([]);
        setHoverPoint(null);
      } else if (e.key === 'Backspace' && draftPoints.length > 0) {
        setDraftPoints((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && draftPoints.length >= 2) {
        finishDraftDrawing(draftPoints);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editorOpen, drawTool, draftPoints, activeLayerId, project.id]);

  // Handle Map Click / Mousemove / Right-click for Drawing & Measuring
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const onMouseMove = (e: L.LeafletMouseEvent) => {
      if ((editorOpen && drawTool !== 'select') || measureMode !== 'none') {
        const { pt, snapped } = snapCoordinate(map, e.latlng);
        setHoverPoint(pt);
        setSnappedPoint(snapped ? pt : null);
      }
    };

    const onClick = async (e: L.LeafletMouseEvent) => {
      const { pt } = snapCoordinate(map, e.latlng);

      if (measureMode !== 'none') {
        const next: [number, number][] = [...measurePoints, pt];
        setMeasurePoints(next);
        if (measureMode === 'line' && next.length >= 2) {
          const dist = turf.length(turf.lineString(next), { units: 'meters' });
          setMeasureResult(`Chiều dài: ${dist.toFixed(2)} m (${(dist / 1000).toFixed(3)} km)`);
        } else if (measureMode === 'polygon' && next.length >= 3) {
          const area = turf.area(turf.polygon([[...next, next[0]]]));
          setMeasureResult(`Diện tích: ${area.toFixed(2)} m²`);
        }
        return;
      }

      if (!editorOpen || drawTool === 'select') return;

      if (drawTool === 'point') {
        const res = await api.post<CadastralFeature>(`/projects/${project.id}/features`, {
          layerId: activeLayerId,
          groupName: `Điểm ${features.length + 1}`,
          geometryType: 'Point',
          coordinates: pt,
          source: 'drawn',
          properties: { nhanHienThi: `Đ${features.length + 1}` },
        });
        mergeFeature(res.data);
        setSelectedFeatureId(res.data.id);
        message.success('Đã chấm điểm mới.');
        return;
      }

      // Close polygon if user clicks near the first vertex
      if (drawTool === 'polygon' && draftPoints.length >= 3) {
        const firstPx = map.latLngToContainerPoint([draftPoints[0][1], draftPoints[0][0]]);
        const clickPx = map.latLngToContainerPoint(e.latlng);
        if (firstPx.distanceTo(clickPx) < 14) {
          await finishDraftDrawing(draftPoints);
          return;
        }
      }

      setDraftPoints((prev) => [...prev, pt]);
    };

    const onContextMenu = (e: L.LeafletMouseEvent) => {
      if (editorOpen && draftPoints.length > 0) {
        e.originalEvent.preventDefault();
        setDraftPoints((prev) => prev.slice(0, -1));
      }
    };

    const onDblClick = async (e: L.LeafletMouseEvent) => {
      if (!editorOpen || (drawTool !== 'polygon' && drawTool !== 'line')) return;
      L.DomEvent.stopPropagation(e);
      if (draftPoints.length >= 2) {
        await finishDraftDrawing(draftPoints);
      }
    };

    map.on('mousemove', onMouseMove);
    map.on('click', onClick);
    map.on('contextmenu', onContextMenu);
    map.on('dblclick', onDblClick);
    return () => {
      map.off('mousemove', onMouseMove);
      map.off('click', onClick);
      map.off('contextmenu', onContextMenu);
      map.off('dblclick', onDblClick);
    };
  }, [measureMode, measurePoints, editorOpen, drawTool, draftPoints, activeLayerId, project.id, features, visibleLayerIds, snapVertex]);

  // Render Measure / Draft Rubber-Band Overlay + Snap Indicator
  useEffect(() => {
    const group = measureLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (snappedPoint) {
      L.circleMarker([snappedPoint[1], snappedPoint[0]], {
        radius: 9,
        color: '#22c55e',
        weight: 2.5,
        fillColor: '#22c55e',
        fillOpacity: 0.25,
      }).addTo(group);
    }

    const pts = measureMode !== 'none' ? measurePoints : draftPoints;
    if (pts.length === 0) return;

    const previewPts = hoverPoint ? [...pts, hoverPoint] : pts;
    const latlngs = previewPts.map((p) => [p[1], p[0]] as [number, number]);

    if ((drawTool === 'polygon' || measureMode === 'polygon') && latlngs.length >= 3) {
      L.polygon(latlngs, {
        color: '#facc15',
        weight: 2.5,
        dashArray: '6 4',
        fillColor: '#facc15',
        fillOpacity: 0.2,
      }).addTo(group);
    } else {
      L.polyline(latlngs, { color: '#facc15', weight: 2.5, dashArray: '6 4' }).addTo(group);
    }

    pts.forEach((p, idx) => {
      L.circleMarker([p[1], p[0]], {
        radius: idx === 0 && drawTool === 'polygon' && pts.length >= 3 ? 7 : 5,
        color: idx === 0 ? '#22c55e' : '#ffffff',
        weight: 2,
        fillColor: '#d9232e',
        fillOpacity: 1,
      }).addTo(group);
    });
  }, [measurePoints, draftPoints, hoverPoint, snappedPoint, measureMode, drawTool]);

  const handleUpdateFeature = async (feat: CadastralFeature) => {
    const existing = features.find((f) => f.id === feat.id);
    if (existing && lockedLayerIds.has(existing.layerId)) {
      message.warning('Lớp này đang bị khóa');
      return;
    }
    const lock = featureLocks[feat.id];
    if (lock && lock.socketId !== mySocketId) {
      message.warning(`Đối tượng đang được chỉnh sửa bởi ${lock.fullName}`);
      return;
    }
    setFeatures((prev) => prev.map((f) => (f.id === feat.id ? feat : f)));
    await api.put(`/projects/${project.id}/features/${feat.id}`, feat);
  };

  const handleDeleteFeature = async (id: string) => {
    const existing = features.find((f) => f.id === id);
    if (existing && lockedLayerIds.has(existing.layerId)) {
      message.warning('Lớp này đang bị khóa');
      return;
    }
    const lock = featureLocks[id];
    if (lock && lock.socketId !== mySocketId) {
      message.warning(`Đối tượng đang được chỉnh sửa bởi ${lock.fullName}`);
      return;
    }
    await api.delete(`/projects/${project.id}/features/${id}`);
    setFeatures((prev) => prev.filter((f) => f.id !== id));
    setSelectedFeatureId(null);
    message.success('Đã xóa đối tượng.');
  };

  const handleImportGeoJson = async (fc: any) => {
    const list = Array.isArray(fc?.features) ? fc.features : [];
    let count = 0;
    for (const item of list) {
      if (!item?.geometry) continue;
      const res = await api.post<CadastralFeature>(`/projects/${project.id}/features`, {
        layerId: Number(item.properties?.layerId ?? activeLayerId),
        groupName: item.properties?.groupName ?? `Import ${count + 1}`,
        geometryType: item.geometry.type,
        coordinates: item.geometry.coordinates,
        source: 'imported',
        properties: item.properties ?? {},
      });
      mergeFeature(res.data);
      count++;
    }
    message.success(`Đã nhập ${count} đối tượng từ GeoJSON.`);
  };

  const togglePanel = (p: ActivePanel) => setActivePanel((prev) => (prev === p ? null : p));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

      {/* Swipe compare visual divider when active */}
      {activePanel === 'compare' && compareMode === 'swipe' && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${swipePercent}%`,
            width: 3,
            background: '#d9232e',
            zIndex: 850,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Online Editors Floating Pill */}
      <div
        style={{
          position: 'absolute',
          top: editorOpen ? 76 : 14,
          left: editorOpen ? 328 : 14,
          zIndex: 945,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          color: '#f8fafc',
          padding: '5px 12px',
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.28)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          transition: 'top 0.2s ease, left 0.2s ease',
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: '#22c55e',
            boxShadow: '0 0 0 3px rgba(34, 197, 94, 0.25)',
            display: 'inline-block',
            flexShrink: 0,
          }}
        />
        <Text style={{ color: '#f8fafc', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {onlineUsers.length} đang biên tập
        </Text>
        {onlineUsers.length > 0 && (
          <Avatar.Group
            size={24}
            max={{
              count: 5,
              style: {
                backgroundColor: '#334155',
                color: '#f8fafc',
                fontSize: 11,
                border: '1.5px solid #0f172a',
              },
            }}
          >
            {onlineUsers.map((u) => (
              <Tooltip key={u.socketId} title={u.socketId === mySocketId ? `${u.fullName} (Bạn)` : u.fullName}>
                <Avatar
                  size={24}
                  style={{
                    backgroundColor: sanitizeColor(u.color),
                    color: '#ffffff',
                    fontSize: 10,
                    fontWeight: 700,
                    border: '1.5px solid #0f172a',
                    cursor: 'default',
                  }}
                >
                  {getInitials(u.fullName)}
                </Avatar>
              </Tooltip>
            ))}
          </Avatar.Group>
        )}
      </div>

      {/* Right Floating Toolbar (15 controls matching 3dg.vn) */}
      <div
        className="map-floating-toolbar"
        style={{
          zIndex: 960,
          background: 'rgba(255, 255, 255, 0.78)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(226, 232, 240, 0.9)',
          borderRadius: 14,
          padding: 6,
          gap: 5,
          boxShadow: '0 10px 28px rgba(15, 23, 42, 0.14)',
        }}
      >
        <FloatingMapToolButton title="Phóng to" icon={<PlusOutlined />} onClick={() => mapRef.current?.zoomIn()} />
        <FloatingMapToolButton title="Thu nhỏ" icon={<MinusOutlined />} onClick={() => mapRef.current?.zoomOut()} />
        <FloatingMapToolButton
          title="Đặt lại góc nhìn"
          icon={<ReloadOutlined />}
          onClick={() => mapRef.current?.setView([project.center.lat, project.center.lng], project.center.zoom)}
        />
        <div style={{ height: 1, background: 'rgba(148, 163, 184, 0.3)', margin: '2px 4px' }} />
        <FloatingMapToolButton
          title="Tìm kiếm đối tượng"
          icon={<SearchOutlined />}
          active={activePanel === 'search'}
          onClick={() => togglePanel('search')}
        />
        <FloatingMapToolButton
          title="Danh sách ảnh trực giao"
          icon={<AppstoreOutlined />}
          active={activePanel === 'ortho'}
          onClick={() => togglePanel('ortho')}
        />
        <FloatingMapToolButton
          title="Danh sách bản vẽ kỹ thuật"
          icon={<FileTextOutlined />}
          active={activePanel === 'cad'}
          onClick={() => togglePanel('cad')}
        />
        <FloatingMapToolButton
          title="So sánh lớp"
          icon={<SplitCellsOutlined />}
          active={activePanel === 'compare'}
          onClick={() => togglePanel('compare')}
        />
        <FloatingMapToolButton
          title="Đo đạc 2D"
          icon={<ColumnWidthOutlined />}
          active={activePanel === 'measure'}
          onClick={() => togglePanel('measure')}
        />
        <FloatingMapToolButton
          title="Tìm vị trí"
          icon={<AimOutlined />}
          active={activePanel === 'location'}
          onClick={() => togglePanel('location')}
        />
        <FloatingMapToolButton
          title="Danh sách quy chủ"
          icon={<TeamOutlined />}
          active={activePanel === 'owners'}
          onClick={() => togglePanel('owners')}
        />
        <FloatingMapToolButton
          title="Biên tập dữ liệu (63 lớp)"
          icon={<EditOutlined />}
          active={editorOpen}
          onClick={() => setEditorOpen(!editorOpen)}
        />
        <div style={{ height: 1, background: 'rgba(148, 163, 184, 0.3)', margin: '2px 4px' }} />
        <FloatingMapToolButton
          title="Cài đặt dự án"
          icon={<SettingOutlined />}
          active={activePanel === 'settings'}
          onClick={() => togglePanel('settings')}
        />
        <FloatingMapToolButton
          title="Thay đổi bản đồ nền"
          icon={<GlobalOutlined />}
          active={activePanel === 'basemap'}
          onClick={() => togglePanel('basemap')}
        />
        <FloatingMapToolButton
          title="Bật/Tắt VR360"
          icon={<CameraOutlined />}
          active={showVr360}
          onClick={() => setShowVr360(!showVr360)}
        />
        <FloatingMapToolButton
          title="Bật/Tắt bản vẽ kỹ thuật"
          icon={<EnvironmentOutlined />}
          active={showCad}
          onClick={() => setShowCad(!showCad)}
        />
      </div>

      {/* Floating Tool Panels */}
      {activePanel && (
        <div
          className="map-floating-panel"
          style={{
            padding: 16,
            background: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(226, 232, 240, 0.9)',
            borderRadius: 14,
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.16)',
          }}
        >
          {activePanel === 'ortho' && (
            <>
              <Text strong>Danh sách ảnh trực giao ({orthoStates.length})</Text>
              <Divider style={{ margin: '10px 0' }} />
              <List
                size="small"
                dataSource={orthoStates}
                renderItem={(item) => (
                  <List.Item>
                    <Space direction="vertical" style={{ width: '100%' }} size={4}>
                      <Checkbox
                        checked={item.visible}
                        onChange={(e) =>
                          setOrthoStates((prev) =>
                            prev.map((o) => (o.id === item.id ? { ...o, visible: e.target.checked } : o)),
                          )
                        }
                      >
                        <Text style={{ fontSize: 12 }}>{item.name}</Text>
                      </Checkbox>
                      <Text type="secondary" style={{ fontSize: 11 }}>{item.date}</Text>
                    </Space>
                  </List.Item>
                )}
              />
            </>
          )}

          {activePanel === 'cad' && (
            <>
              <Text strong>Danh sách bản vẽ kỹ thuật ({cadStates.length})</Text>
              <Divider style={{ margin: '10px 0' }} />
              <List
                size="small"
                dataSource={cadStates}
                renderItem={(item) => (
                  <List.Item>
                    <Checkbox
                      checked={item.visible}
                      onChange={(e) =>
                        setCadStates((prev) =>
                          prev.map((c) => (c.id === item.id ? { ...c, visible: e.target.checked } : c)),
                        )
                      }
                    >
                      <Space size={6}>
                        <Tag color="blue">{item.format}</Tag>
                        <Text style={{ fontSize: 12 }}>{item.name}</Text>
                      </Space>
                    </Checkbox>
                  </List.Item>
                )}
              />
            </>
          )}

          {activePanel === 'compare' && (
            <>
              <Text strong>So sánh lớp dữ liệu</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Radio.Group value={compareMode} onChange={(e) => setCompareMode(e.target.value)} style={{ marginBottom: 12 }}>
                <Radio.Button value="swipe">Kéo lớp</Radio.Button>
                <Radio.Button value="spyglass">Kính soi</Radio.Button>
                <Radio.Button value="sync">Đồng bộ</Radio.Button>
              </Radio.Group>
              {compareMode === 'swipe' && (
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>Vị trí thanh kéo ({swipePercent}%)</Text>
                  <Slider value={swipePercent} onChange={setSwipePercent} />
                </div>
              )}
            </>
          )}

          {activePanel === 'measure' && (
            <>
              <Text strong>Đo đạc 2D</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Space wrap style={{ marginBottom: 12 }}>
                <Button size="small" type={measureMode === 'line' ? 'primary' : 'default'} danger={measureMode === 'line'} onClick={() => { setMeasureMode('line'); setMeasurePoints([]); setMeasureResult(''); }}>
                  Đo đường
                </Button>
                <Button size="small" type={measureMode === 'polygon' ? 'primary' : 'default'} danger={measureMode === 'polygon'} onClick={() => { setMeasureMode('polygon'); setMeasurePoints([]); setMeasureResult(''); }}>
                  Đo đa giác
                </Button>
                <Button size="small" onClick={() => { setMeasureMode('none'); setMeasurePoints([]); setMeasureResult(''); }}>
                  Xóa
                </Button>
              </Space>
              <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                Click trực tiếp lên bản đồ để chấm các đỉnh đo.
              </Text>
              {measureResult && (
                <Tag color="red" style={{ marginTop: 10, fontSize: 13, padding: '4px 10px' }}>
                  {measureResult}
                </Tag>
              )}
            </>
          )}

          {activePanel === 'location' && (
            <>
              <Text strong>Tìm vị trí</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Tabs
                size="small"
                items={[
                  {
                    key: 'coord',
                    label: 'Tọa độ VN-2000',
                    children: (
                      <Space direction="vertical" style={{ width: '100%' }}>
                        <Input placeholder="X (Northing, VD: 2219845)" value={jumpX} onChange={(e) => setJumpX(e.target.value)} />
                        <Input placeholder="Y (Easting, VD: 615312)" value={jumpY} onChange={(e) => setJumpY(e.target.value)} />
                        <Button
                          type="primary"
                          danger
                          block
                          onClick={() => {
                            const { lat, lng } = vn2000ToWgs84(Number(jumpX), Number(jumpY));
                            mapRef.current?.setView([lat, lng], 18);
                          }}
                        >
                          Đi đến tọa độ
                        </Button>
                      </Space>
                    ),
                  },
                  {
                    key: 'gps',
                    label: 'Của tôi',
                    children: (
                      <Button
                        block
                        onClick={() =>
                          navigator.geolocation.getCurrentPosition(
                            (pos) => mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 17),
                            () => message.warning('Không thể truy cập vị trí trình duyệt.'),
                          )
                        }
                      >
                        Định vị GPS hiện tại
                      </Button>
                    ),
                  },
                ]}
              />
            </>
          )}

          {activePanel === 'search' && (
            <>
              <Text strong>Tìm kiếm đối tượng</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Input
                placeholder="Nhập số thửa, loại đất (VD: 81, ONT)..."
                value={attrQuery}
                onChange={(e) => setAttrQuery(e.target.value)}
                style={{ marginBottom: 10 }}
              />
              <List
                size="small"
                dataSource={features.filter((f) =>
                  `${f.groupName} ${f.properties.soThua ?? ''} ${f.properties.maLoaiDat ?? ''}`.toLowerCase().includes(attrQuery.toLowerCase()),
                )}
                renderItem={(f) => (
                  <List.Item style={{ cursor: 'pointer' }} onClick={() => handleSelectFeature(f.id)}>
                    <Text style={{ fontSize: 12 }}>
                      <strong>{f.groupName}</strong> — Thửa {f.properties.soThua ?? '-'} ({f.properties.maLoaiDat ?? 'N/A'})
                    </Text>
                  </List.Item>
                )}
              />
            </>
          )}

          {activePanel === 'owners' && (
            <>
              <Text strong>Danh sách quy chủ ({owners.length} chủ thửa)</Text>
              <Divider style={{ margin: '10px 0' }} />
              <List
                size="small"
                dataSource={owners}
                renderItem={(o) => (
                  <List.Item
                    style={{ cursor: 'pointer' }}
                    onClick={() => mapRef.current?.setView([o.lat, o.lng], 19)}
                  >
                    <Space direction="vertical" size={2}>
                      <Space>
                        <Text strong>{o.owner.hoTenChuHo}</Text>
                        <Tag color={o.signingStatus === 'signed' ? 'green' : 'orange'}>
                          {o.signingStatus === 'signed' ? 'Đã ký' : 'Chưa ký'}
                        </Tag>
                      </Space>
                      <Text type="secondary" style={{ fontSize: 11 }}>CCCD: {o.owner.cccd}</Text>
                      <Text type="secondary" style={{ fontSize: 11 }}>{o.owner.diaChi}</Text>
                    </Space>
                  </List.Item>
                )}
              />
            </>
          )}

          {activePanel === 'settings' && (
            <>
              <Text strong>Cài đặt dự án</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Space direction="vertical" style={{ width: '100%' }} size={12}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Chia sẻ dự án</Text>
                  <Switch defaultChecked={project.shareEnabled} />
                </div>
                <Text strong style={{ fontSize: 12 }}>Điểm khống chế (GCP — Kinh tuyến {project.meridian})</Text>
                <List
                  size="small"
                  dataSource={project.gcps}
                  renderItem={(g) => (
                    <List.Item>
                      <Text style={{ fontSize: 11 }}>
                        <strong>{g.name}</strong> · X:{g.x} Y:{g.y} Z:{g.z}
                      </Text>
                    </List.Item>
                  )}
                />
              </Space>
            </>
          )}

          {activePanel === 'basemap' && (
            <>
              <Text strong>Thay đổi bản đồ nền</Text>
              <Divider style={{ margin: '10px 0' }} />
              <Radio.Group value={basemap} onChange={(e) => setBasemap(e.target.value)}>
                <Space direction="vertical">
                  {Object.entries(BASEMAPS).map(([k, v]) => (
                    <Radio key={k} value={k}>{v.label}</Radio>
                  ))}
                </Space>
              </Radio.Group>
            </>
          )}
        </div>
      )}

      {/* 63-Layer Cadastral CAD Editor Overlay */}
      {editorOpen && (
        <CadastralEditorOverlay
          layers={cadastralLayers}
          features={features}
          selectedFeatureId={selectedFeatureId}
          activeLayerId={activeLayerId}
          drawTool={drawTool}
          visibleLayerIds={visibleLayerIds}
          lockedLayerIds={lockedLayerIds}
          snapVertex={snapVertex}
          onSelectFeature={handleSelectFeature}
          onChangeActiveLayer={handleChangeActiveLayer}
          onChangeDrawTool={(tool) => {
            setDrawTool(tool);
            setDraftPoints([]);
            setHoverPoint(null);
          }}
          onToggleLayerVisible={(id) =>
            setVisibleLayerIds((prev) => {
              const next = new Set(prev);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            })
          }
          onShowAllLayers={() =>
            setVisibleLayerIds(
              new Set(cadastralLayers.length > 0 ? cadastralLayers.map((l) => l.id) : Array.from({ length: 63 }, (_, i) => i + 1)),
            )
          }
          onHideAllLayers={() => setVisibleLayerIds(new Set())}
          onToggleLayerLock={handleToggleLayerLock}
          onChangeSnapVertex={setSnapVertex}
          onUpdateFeature={handleUpdateFeature}
          onDeleteFeature={handleDeleteFeature}
          onImportGeoJson={handleImportGeoJson}
          onClose={() => setEditorOpen(false)}
        />
      )}

      {/* Prominent Floating Drawing Action Pill */}
      {editorOpen && (drawTool === 'line' || drawTool === 'polygon') && draftPoints.length > 0 && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            bottom: 60,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1000,
            background: 'rgba(15, 23, 42, 0.9)',
            backdropFilter: 'blur(12px)',
            color: '#f8fafc',
            padding: '8px 16px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.38)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              background: 'rgba(250, 204, 21, 0.14)',
              border: '1px solid rgba(250, 204, 21, 0.35)',
              color: '#fde047',
              fontSize: 12,
              fontWeight: 600,
              padding: '2px 10px',
              borderRadius: 999,
            }}
          >
            {drawTool === 'polygon'
              ? `Đang vẽ vùng: ${draftPoints.length} đỉnh`
              : `Đang vẽ đường: ${draftPoints.length} đỉnh`}
          </span>
          {(() => {
            const isCompleteDisabled =
              drawTool === 'polygon' ? draftPoints.length < 3 : draftPoints.length < 2;
            return (
              <Button
                size="small"
                type="primary"
                disabled={isCompleteDisabled}
                style={
                  isCompleteDisabled
                    ? {
                        color: '#94a3b8',
                        background: 'rgba(255, 255, 255, 0.08)',
                        borderColor: 'rgba(255, 255, 255, 0.12)',
                        borderRadius: 999,
                      }
                    : {
                        background: '#2563eb',
                        borderColor: '#2563eb',
                        color: '#ffffff',
                        fontWeight: 600,
                        borderRadius: 999,
                        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.4)',
                      }
                }
                onClick={() => finishDraftDrawing(draftPoints)}
              >
                Hoàn thành (Enter)
              </Button>
            );
          })()}
          <Button
            size="small"
            style={{
              background: 'rgba(255, 255, 255, 0.09)',
              borderColor: 'rgba(255, 255, 255, 0.16)',
              color: '#f1f5f9',
              borderRadius: 999,
            }}
            onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
          >
            Lùi 1 điểm (Backspace)
          </Button>
          <Button
            size="small"
            danger
            style={{
              background: 'rgba(225, 29, 72, 0.18)',
              borderColor: 'rgba(244, 63, 94, 0.45)',
              color: '#fda4af',
              fontWeight: 600,
              borderRadius: 999,
            }}
            onClick={() => {
              setDraftPoints([]);
              setHoverPoint(null);
            }}
          >
            Hủy vẽ (Esc)
          </Button>
        </div>
      )}

      {/* Bottom VN-2000 Status Bar */}
      <div
        className="map-status-bar"
        style={{
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 6px 20px rgba(15, 23, 42, 0.24)',
          borderRadius: 10,
          fontVariantNumeric: 'tabular-nums',
          ...(editorOpen ? { gap: 8, padding: '6px 10px', fontSize: 11 } : {}),
        }}
      >
        {!editorOpen && (
          <span><strong>VN-2000 (EPSG:3405)</strong></span>
        )}
        <span>X: {cursorVn2000.x.toFixed(3)}</span>
        <span>Y: {cursorVn2000.y.toFixed(3)}</span>
        <span>Zoom: {zoomLevel}</span>
      </div>

      {/* VR360 Panorama Modal */}
      <Modal
        title={activeVrPin?.title}
        open={Boolean(activeVrPin)}
        onCancel={() => setActiveVrPin(null)}
        footer={null}
        width={820}
      >
        {activeVrPin && (
          <div>
            <Vr360PanoramaViewer pin={activeVrPin} />
            <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
              Chụp ngày: {activeVrPin.capturedAt} · Tọa độ: {activeVrPin.lat.toFixed(5)}, {activeVrPin.lng.toFixed(5)}
            </Text>
          </div>
        )}
      </Modal>
    </div>
  );
};
