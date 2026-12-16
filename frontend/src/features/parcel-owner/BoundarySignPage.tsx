import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Result,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CheckCircleOutlined,
  ClearOutlined,
  EditOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { api } from '../../core/api/client';
import type { ParcelOwner } from '../../core/types';

const { Title, Text } = Typography;

interface SignableParcelOwner extends ParcelOwner {
  signatureDataUrl?: string;
}

type BoundarySignApiResponse =
  | SignableParcelOwner
  | { record: SignableParcelOwner }
  | { parcelOwner: SignableParcelOwner }
  | { owner: SignableParcelOwner };

function unwrapOwnerResponse(data: BoundarySignApiResponse): SignableParcelOwner {
  if ('record' in data && data.record) return data.record;
  if ('parcelOwner' in data && data.parcelOwner) return data.parcelOwner;
  if ('owner' in data && data.owner && 'id' in data.owner && 'parcel' in data.owner) {
    return data.owner;
  }
  return data as SignableParcelOwner;
}

export const BoundarySignPage: React.FC = () => {
  const { ownerId } = useParams<{ ownerId: string }>();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [record, setRecord] = useState<SignableParcelOwner | null>(null);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [isResigning, setIsResigning] = useState(false);

  const initCanvas = useCallback(() => {
    setHasDrawn(false);
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(rect.width, 280);
    const height = Math.max(rect.height, 200);
    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  useEffect(() => {
    if (!ownerId) {
      setErrorMsg('Không tìm thấy mã hồ sơ chủ thửa.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    api
      .get<BoundarySignApiResponse>(`/public/sign-boundary/${ownerId}`)
      .then((res) => {
        if (cancelled) return;
        setRecord(unwrapOwnerResponse(res.data));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Không tìm thấy hồ sơ chủ thửa để ký giáp ranh.';
        setErrorMsg(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ownerId]);

  useEffect(() => {
    if (!record) return;
    const timer = window.setTimeout(() => {
      initCanvas();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [record, isResigning, initCanvas]);

  const isSignedRecord = record?.signingStatus === 'signed';
  const canDraw = Boolean(record) && (!isSignedRecord || isResigning);

  const getCanvasPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const startStroke = (clientX: number, clientY: number) => {
    if (!canDraw) return;
    const pt = getCanvasPoint(clientX, clientY);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!pt || !ctx) return;

    isDrawingRef.current = true;
    lastPointRef.current = pt;

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.25, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    setHasDrawn(true);
  };

  const moveStroke = (clientX: number, clientY: number) => {
    if (!canDraw || !isDrawingRef.current) return;
    const pt = getCanvasPoint(clientX, clientY);
    const last = lastPointRef.current;
    const ctx = canvasRef.current?.getContext('2d');
    if (!pt || !last || !ctx) return;

    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
    setHasDrawn(true);
  };

  const endStroke = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleClearSignature = () => {
    initCanvas();
  };

  const handleConfirmSign = async () => {
    if (!ownerId || !canvasRef.current || !canDraw) return;
    if (!hasDrawn) {
      message.warning('Vui lòng ký tên vào khung chữ ký trước khi xác nhận.');
      return;
    }

    const signatureDataUrl = canvasRef.current.toDataURL('image/png');
    setSubmitting(true);
    try {
      const res = await api.post<BoundarySignApiResponse>(`/public/sign-boundary/${ownerId}`, {
        signatureDataUrl,
      });
      const updated = res.data ? unwrapOwnerResponse(res.data) : null;
      setRecord((prev) =>
        updated && updated.id
          ? { ...updated, signatureDataUrl: updated.signatureDataUrl ?? signatureDataUrl }
          : prev
            ? {
                ...prev,
                signingStatus: 'signed',
                signedAt: new Date().toISOString(),
                signatureDataUrl,
              }
            : prev,
      );
      setIsResigning(false);
      setHasDrawn(false);
      message.success('Xác nhận ký giáp ranh thành công!');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Không thể gửi chữ ký xác nhận. Vui lòng thử lại.';
      message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f2f5f9' }}>
        <Spin size="large" tip="Đang tải hồ sơ thửa đất..." />
      </div>
    );
  }

  if (errorMsg || !record) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f2f5f9', padding: 16 }}>
        <Card style={{ maxWidth: 480, width: '100%', borderRadius: 12 }}>
          <Result
            status="error"
            title="Không thể tải thông tin ký giáp ranh"
            subTitle={errorMsg ?? 'Hồ sơ không tồn tại.'}
          />
        </Card>
      </div>
    );
  }

  const isSigned = record.signingStatus === 'signed';

  return (
    <div style={{ minHeight: '100vh', background: '#f2f5f9', padding: '16px 12px 32px' }}>
      <div style={{ maxWidth: 540, margin: '0 auto' }}>
        <Space direction="vertical" size={14} style={{ width: '100%' }}>
          {/* Mobile Header */}
          <Card
            size="small"
            style={{
              background: 'linear-gradient(135deg, #14171a 0%, #262c36 100%)',
              border: 'none',
              borderRadius: 12,
            }}
          >
            <Space align="center" size={10}>
              <SafetyCertificateOutlined style={{ fontSize: 26, color: '#ef4444' }} />
              <div>
                <Title level={5} style={{ color: '#ffffff', margin: 0 }}>
                  Xác nhận ký giáp ranh thửa đất
                </Title>
                <Text style={{ color: '#cbd5e1', fontSize: 12 }}>
                  Hệ thống GeoTwin 3DG · Biên bản điện tử
                </Text>
              </div>
            </Space>
          </Card>

          {isSigned && (
            <Alert
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
              message="Hồ sơ đã được ký xác nhận giáp ranh"
              description={
                record.signedAt
                  ? `Thời gian ký: ${new Date(record.signedAt).toLocaleString('vi-VN')}`
                  : 'Chủ thửa đã hoàn tất ký xác nhận ranh giới.'
              }
            />
          )}

          {/* Owner & Parcel Info */}
          <Card title="Thông tin chủ thửa & thửa đất" size="small" style={{ borderRadius: 12 }}>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Họ tên chủ hộ">
                <Text strong>{record.owner.hoTenChuHo || '—'}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Số CCCD / CMND">
                {record.owner.cccd || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ">
                {record.owner.diaChi || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Số tờ / Số thửa">
                Tờ <Text strong>{record.parcel?.soTo ?? '—'}</Text> · Thửa{' '}
                <Text strong>{record.parcel?.soThua ?? '—'}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Diện tích">
                <Text strong>{record.parcel?.dienTich ?? 0} m²</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái ký">
                <Tag color={isSigned ? 'green' : 'orange'}>
                  {isSigned ? 'Đã ký giáp ranh' : 'Chưa ký giáp ranh'}
                </Tag>
              </Descriptions.Item>
            </Descriptions>
          </Card>

          {/* Existing signature preview if signed */}
          {record.signatureDataUrl && (
            <Card title="Chữ ký đã lưu" size="small" style={{ borderRadius: 12 }}>
              <div style={{ textAlign: 'center', background: '#ffffff', border: '1px solid #e5e9f0', borderRadius: 8, padding: 8 }}>
                <img
                  src={record.signatureDataUrl}
                  alt="Chữ ký đã xác nhận"
                  style={{ maxWidth: '100%', maxHeight: 140, objectFit: 'contain' }}
                />
              </div>
            </Card>
          )}

          {/* Electronic Signature Pad */}
          <Card
            title={
              <Space>
                <EditOutlined />
                <span>Chữ ký điện tử (Ký trực tiếp bằng tay hoặc chuột)</span>
              </Space>
            }
            extra={
              isSigned && !isResigning ? (
                <Button size="small" icon={<EditOutlined />} onClick={() => setIsResigning(true)}>
                  Ký lại
                </Button>
              ) : null
            }
            size="small"
            style={{ borderRadius: 12 }}
          >
            {isSigned && !isResigning ? (
              <Space direction="vertical" size={10} style={{ width: '100%' }}>
                <Alert
                  type="info"
                  showIcon
                  message="Chữ ký đã được ghi nhận"
                  description="Nhấn nút 'Ký lại' nếu bạn muốn thực hiện ký thay thế chữ ký hiện tại."
                />
                <Space style={{ width: '100%', justifyContent: 'space-between' }} wrap>
                  <Button icon={<EditOutlined />} onClick={() => setIsResigning(true)}>
                    Ký lại
                  </Button>
                  <Button
                    type="primary"
                    icon={<CheckCircleOutlined />}
                    disabled
                  >
                    Xác nhận ký giáp ranh
                  </Button>
                </Space>
              </Space>
            ) : (
              <>
                <div
                  style={{
                    border: '1.5px dashed #94a3b8',
                    borderRadius: 10,
                    overflow: 'hidden',
                    background: '#ffffff',
                    marginBottom: 12,
                  }}
                >
                  <canvas
                    ref={canvasRef}
                    style={{
                      width: '100%',
                      height: 220,
                      display: 'block',
                      touchAction: 'none',
                      cursor: 'crosshair',
                    }}
                    onMouseDown={(e) => startStroke(e.clientX, e.clientY)}
                    onMouseMove={(e) => moveStroke(e.clientX, e.clientY)}
                    onMouseUp={endStroke}
                    onMouseLeave={endStroke}
                    onTouchStart={(e) => {
                      const t = e.touches[0];
                      if (t) startStroke(t.clientX, t.clientY);
                    }}
                    onTouchMove={(e) => {
                      const t = e.touches[0];
                      if (t) moveStroke(t.clientX, t.clientY);
                    }}
                    onTouchEnd={endStroke}
                    onTouchCancel={endStroke}
                  />
                </div>

                <Space style={{ width: '100%', justifyContent: 'space-between' }} wrap>
                  <Space>
                    <Button icon={<ClearOutlined />} onClick={handleClearSignature} disabled={submitting}>
                      Xóa chữ ký
                    </Button>
                    {isSigned && isResigning && (
                      <Button onClick={() => setIsResigning(false)} disabled={submitting}>
                        Hủy ký lại
                      </Button>
                    )}
                  </Space>
                  <Button
                    type="primary"
                    className="btn-gradient-primary"
                    icon={<CheckCircleOutlined />}
                    loading={submitting}
                    disabled={!canDraw || !hasDrawn || submitting}
                    onClick={handleConfirmSign}
                  >
                    Xác nhận ký giáp ranh
                  </Button>
                </Space>
              </>
            )}
          </Card>
        </Space>
      </div>
    </div>
  );
};
