import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Button,
  Card,
  Form,
  Input,
  Radio,
  Result,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  EnvironmentOutlined,
  GlobalOutlined,
  LockOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import { api } from '../../core/api/client';
import type { Project, ShareLink } from '../../core/types';
import { wgs84ToVn2000 } from '../../core/utils/vn2000';

const { Title, Text } = Typography;

interface PublicShareResponse {
  link: ShareLink;
  project?: Project | null;
}

interface VerifyShareResponse {
  verified?: boolean;
  ok?: boolean;
  link?: ShareLink;
  project?: Project | null;
}

const SCOPE_LABELS: Record<ShareLink['scopes'][number], string> = {
  '2d': '2D',
  '3d': '3D',
  pointcloud: 'Pointcloud',
};

const BASEMAPS: Record<'satellite' | 'hybrid' | 'streets', { label: string; url: string }> = {
  satellite: {
    label: 'Vệ tinh',
    url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
  },
  hybrid: {
    label: 'Ảnh vệ tinh + Nhãn',
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
  },
  streets: {
    label: 'Đường phố',
    url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
  },
};

export const PublicSharePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const basemapLayerRef = useRef<L.TileLayer | null>(null);
  const orthoGroupRef = useRef<L.LayerGroup | null>(null);

  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [link, setLink] = useState<ShareLink | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [basemap, setBasemap] = useState<'satellite' | 'hybrid' | 'streets'>('hybrid');
  const [cursorVn, setCursorVn] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoomLevel, setZoomLevel] = useState<number>(17);

  useEffect(() => {
    if (!token) {
      setErrorMsg('Liên kết chia sẻ không hợp lệ.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    api
      .get<PublicShareResponse>(`/public/share/${token}`)
      .then((res) => {
        if (cancelled) return;
        const shareLink = res.data.link;
        const shareProject = res.data.project ?? null;
        setLink(shareLink);
        setProject(shareProject);
        setUnlocked(!shareLink.passwordProtected);

        const initialCenter = shareLink.camera ?? shareProject?.center ?? { lat: 20.0685, lng: 106.1025, zoom: 17 };
        setCursorVn(wgs84ToVn2000(initialCenter.lng, initialCenter.lat));
        setZoomLevel(initialCenter.zoom);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Liên kết chia sẻ không tồn tại hoặc đã hết hạn.';
        setErrorMsg(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!unlocked || !link || !mapContainerRef.current || mapRef.current) return;

    const center = link.camera ?? project?.center ?? { lat: 20.0685, lng: 106.1025, zoom: 17 };
    setCursorVn(wgs84ToVn2000(center.lng, center.lat));
    setZoomLevel(center.zoom);

    const map = L.map(mapContainerRef.current, {
      center: [center.lat, center.lng],
      zoom: center.zoom,
      zoomControl: true,
      attributionControl: false,
    });

    const tileLayer = L.tileLayer(BASEMAPS[basemap].url, { maxZoom: 21 }).addTo(map);
    basemapLayerRef.current = tileLayer;

    const orthoGroup = L.layerGroup().addTo(map);
    orthoGroupRef.current = orthoGroup;

    if (project?.orthoLayers?.length) {
      for (const layer of project.orthoLayers) {
        if (layer.visible && layer.tileUrl) {
          L.tileLayer(layer.tileUrl, {
            opacity: layer.opacity ?? 1,
            maxZoom: 21,
          }).addTo(orthoGroup);
        }
      }
    }

    L.circleMarker([center.lat, center.lng], {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: '#d9232e',
      fillOpacity: 0.95,
    })
      .addTo(map)
      .bindTooltip(project?.name ?? link.name);

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setCursorVn(wgs84ToVn2000(e.latlng.lng, e.latlng.lat));
    });
    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      basemapLayerRef.current = null;
      orthoGroupRef.current = null;
    };
  }, [unlocked, link, project]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (basemapLayerRef.current) {
      map.removeLayer(basemapLayerRef.current);
    }
    basemapLayerRef.current = L.tileLayer(BASEMAPS[basemap].url, { maxZoom: 21 }).addTo(map);
    basemapLayerRef.current.bringToBack();
  }, [basemap]);

  const handleUnlock = async (values: { password: string }) => {
    if (!token) return;
    setVerifying(true);
    try {
      const res = await api.post<VerifyShareResponse>(`/public/share/${token}/verify`, {
        password: values.password,
      });
      if (res.data?.verified === false || res.data?.ok === false) {
        message.error('Mật khẩu không chính xác.');
        return;
      }
      if (res.data?.link) setLink(res.data.link);
      if (res.data?.project) setProject(res.data.project);
      setUnlocked(true);
      message.success('Đã mở khóa liên kết chia sẻ.');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Mật khẩu không chính xác.';
      message.error(msg);
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f2f5f9' }}>
        <Spin size="large" tip="Đang tải dữ liệu chia sẻ..." />
      </div>
    );
  }

  if (errorMsg || !link) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f2f5f9', padding: 16 }}>
        <Card style={{ maxWidth: 480, width: '100%', borderRadius: 12 }}>
          <Result
            status="error"
            title="Không thể truy cập liên kết"
            subTitle={errorMsg ?? 'Liên kết không hợp lệ.'}
          />
        </Card>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #14171a 0%, #242a33 100%)',
          padding: 16,
        }}
      >
        <Card
          style={{
            maxWidth: 420,
            width: '100%',
            borderRadius: 14,
            boxShadow: '0 20px 50px rgba(0,0,0,0.35)',
          }}
        >
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 12,
                  background: 'rgba(217, 35, 46, 0.1)',
                  color: '#d9232e',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 24,
                  marginBottom: 12,
                }}
              >
                <LockOutlined />
              </div>
              <Title level={4} style={{ margin: 0 }}>
                Liên kết được bảo vệ bằng mật khẩu
              </Title>
              <Text type="secondary" style={{ display: 'block', marginTop: 6 }}>
                {project?.name ? `${project.name} — ` : ''}
                {link.name}
              </Text>
            </div>

            <Form layout="vertical" onFinish={handleUnlock}>
              <Form.Item
                name="password"
                label="Nhập mật khẩu truy cập"
                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
              >
                <Input.Password size="large" placeholder="Mật khẩu..." autoFocus />
              </Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                size="large"
                block
                loading={verifying}
                icon={<UnlockOutlined />}
                className="btn-gradient-primary"
              >
                Mở khóa xem bản đồ
              </Button>
            </Form>
          </Space>
        </Card>
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', width: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Clean Public Viewer Header */}
      <header
        style={{
          background: '#14171a',
          color: '#ffffff',
          padding: '10px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          zIndex: 1000,
        }}
      >
        <Space size={12} wrap>
          <Space size={8}>
            <GlobalOutlined style={{ color: '#d9232e', fontSize: 18 }} />
            <Text strong style={{ color: '#ffffff', fontSize: 16 }}>
              {project?.name ?? 'GeoTwin 3DG Public Viewer'}
            </Text>
          </Space>
          <Tag color="default" style={{ background: 'rgba(255,255,255,0.1)', color: '#e2e8f0', border: 'none' }}>
            {link.name}
          </Tag>
          <Space size={4}>
            {link.scopes.map((scope) => (
              <Tag key={scope} color="red">
                {SCOPE_LABELS[scope] ?? scope.toUpperCase()}
              </Tag>
            ))}
          </Space>
        </Space>

        <Radio.Group
          size="small"
          value={basemap}
          onChange={(e) => setBasemap(e.target.value)}
          optionType="button"
          buttonStyle="solid"
        >
          <Radio.Button value="hybrid">Vệ tinh + Nhãn</Radio.Button>
          <Radio.Button value="satellite">Vệ tinh</Radio.Button>
          <Radio.Button value="streets">Đường phố</Radio.Button>
        </Radio.Group>
      </header>

      {/* Embedded Leaflet 2D Map */}
      <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
        <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

        <div className="map-status-bar">
          <span>
            <EnvironmentOutlined style={{ marginRight: 6, color: '#f87171' }} />
            <strong>VN-2000 (EPSG:3405)</strong>
          </span>
          <span>X: {cursorVn.x.toFixed(3)}</span>
          <span>Y: {cursorVn.y.toFixed(3)}</span>
          <span>Zoom: {zoomLevel}</span>
        </div>
      </div>
    </div>
  );
};
