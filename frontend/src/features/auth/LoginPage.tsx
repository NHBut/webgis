import React, { useEffect, useState } from 'react';
import { Button, Card, Checkbox, Form, Input, Modal, Select, Typography, message } from 'antd';
import {
  BorderOutlined,
  CompassOutlined,
  DeploymentUnitOutlined,
  LockOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../../core/api/client';
import { useAuth } from './AuthContext';

const { Title, Text } = Typography;

const HERO_FEATURES = [
  {
    icon: <CompassOutlined />,
    title: 'Dữ liệu Không gian 2D / 3D / Pointcloud',
    desc: 'Trực quan hóa ảnh trực giao, mô hình 3D Mesh và đám mây điểm LiDAR độ phân giải cao.',
  },
  {
    icon: <BorderOutlined />,
    title: 'Biên tập Địa chính 63 Lớp · VN-2000',
    desc: 'Chuẩn hóa bản đồ số, quy chủ thửa đất và ký số ranh giới trực tuyến.',
  },
  {
    icon: <DeploymentUnitOutlined />,
    title: 'VR360 & Chia sẻ Bảo mật RBAC',
    desc: 'Khám phá toàn cảnh 360° kết hợp phân quyền truy cập và chia sẻ liên kết an toàn.',
  },
];

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [captcha, setCaptcha] = useState<{ captchaId: string; svg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [regForm] = Form.useForm();

  const loadCaptcha = async () => {
    try {
      const res = await api.get<{ captchaId: string; svg: string }>('/authentication/captcha');
      setCaptcha(res.data);
    } catch {
      message.error('Không thể tải mã xác thực.');
    }
  };

  useEffect(() => {
    loadCaptcha();
  }, []);

  const handleLogin = async (values: { username: string; password: string; captchaCode: string }) => {
    if (!captcha) return;
    setSubmitting(true);
    try {
      await login(values.username, values.password, captcha.captchaId, values.captchaCode);
      message.success('Đăng nhập thành công!');
      navigate('/vi');
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Đăng nhập thất bại.');
      loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (values: { username: string; password: string; fullName: string; email: string }) => {
    try {
      await api.post('/authentication/register', values);
      message.success('Đăng ký thành công! Bạn có thể đăng nhập ngay.');
      setRegisterOpen(false);
      regForm.resetFields();
    } catch (err: any) {
      message.error(err?.response?.data?.message ?? 'Đăng ký thất bại.');
    }
  };

  return (
    <div className="login-split-shell" style={{ background: '#f8fafc' }}>
      {/* Left Hero Panel */}
      <section
        style={{
          position: 'relative',
          overflow: 'hidden',
          background: '#0b1120',
          color: '#f8fafc',
          padding: '36px 48px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: 520,
        }}
      >
        {/* Ambient radial glows */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at 16% 18%, rgba(217, 35, 46, 0.24) 0%, transparent 48%), radial-gradient(circle at 86% 82%, rgba(56, 189, 248, 0.14) 0%, transparent 50%)',
            pointerEvents: 'none',
          }}
        />

        {/* SVG Topographic grid & contour pattern */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 800"
          preserveAspectRatio="xMidYMid slice"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: 0.16,
            pointerEvents: 'none',
          }}
        >
          <defs>
            <pattern id="login-topo-grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94a3b8" strokeWidth="0.6" strokeOpacity="0.45" />
            </pattern>
          </defs>
          <rect width="800" height="800" fill="url(#login-topo-grid)" />
          <g fill="none" stroke="#cbd5e1" strokeWidth="1.1">
            <path d="M-40,180 C120,120 260,260 440,180 C600,110 700,210 860,150" />
            <path d="M-40,260 C140,200 280,340 460,250 C620,170 720,280 860,220" strokeOpacity="0.7" />
            <path d="M-40,350 C160,290 300,430 480,330 C640,240 730,360 860,300" strokeOpacity="0.55" />
            <path d="M-40,520 C140,460 320,580 510,490 C670,410 740,510 860,460" stroke="#d9232e" strokeOpacity="0.7" />
            <path d="M-40,610 C180,550 350,670 530,580 C680,505 750,590 860,550" strokeOpacity="0.45" />
            <circle cx="580" cy="220" r="110" strokeDasharray="4 6" strokeOpacity="0.55" />
            <circle cx="580" cy="220" r="165" strokeOpacity="0.3" />
          </g>
        </svg>

        {/* Top Brand Badge */}
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #d9232e 0%, #991b1b 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 18px rgba(217, 35, 46, 0.35)',
                fontWeight: 800,
                fontSize: 16,
                color: '#ffffff',
              }}
            >
              3D
            </div>
            <div>
              <div className="brand-heading" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1, color: '#ffffff' }}>
                3<span style={{ color: '#d9232e' }}>dg</span>
              </div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.16em', color: '#94a3b8' }}>
                DIGITAL TWIN PLATFORM
              </div>
            </div>
          </div>

          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: '#e2e8f0',
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              padding: '5px 12px',
              borderRadius: 999,
              letterSpacing: '0.04em',
            }}
          >
            VN-2000 · EPSG:3405
          </span>
        </div>

        {/* Center Hero Copy & Feature Highlights */}
        <div style={{ position: 'relative', zIndex: 1, margin: '40px 0', maxWidth: 540 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '5px 12px',
              borderRadius: 999,
              background: 'rgba(217, 35, 46, 0.16)',
              border: '1px solid rgba(217, 35, 46, 0.35)',
              color: '#fda4af',
              fontSize: 12,
              fontWeight: 600,
              marginBottom: 18,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: '#d9232e',
                boxShadow: '0 0 8px #d9232e',
              }}
            />
            Nền tảng Bản sao số 3D GIS Việt Nam
          </div>

          <h1
            className="brand-heading"
            style={{
              fontSize: 'clamp(38px, 4.5vw, 54px)',
              fontWeight: 800,
              lineHeight: 1.06,
              margin: '0 0 12px 0',
              color: '#ffffff',
            }}
          >
            3D <span style={{ color: '#d9232e' }}>GIS</span>
            <span style={{ display: 'block', fontSize: 'clamp(20px, 2.2vw, 26px)', fontWeight: 600, color: '#cbd5e1', marginTop: 8 }}>
              From Sky to Digital Twin
            </span>
          </h1>

          <p style={{ fontSize: 15, lineHeight: 1.65, color: '#94a3b8', margin: '0 0 28px 0' }}>
            Nền tảng hàng đầu Việt Nam về Dữ liệu Không gian online, Biên tập địa chính 63 lớp, Bản đồ số 3D &amp; Quy chủ đất.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {HERO_FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="glass-dark"
                style={{
                  borderRadius: 12,
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 14,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    background: 'rgba(217, 35, 46, 0.18)',
                    border: '1px solid rgba(217, 35, 46, 0.35)',
                    color: '#fb7185',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 16,
                    flexShrink: 0,
                    marginTop: 2,
                  }}
                >
                  {feat.icon}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#f8fafc', marginBottom: 2 }}>{feat.title}</div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.5, color: '#94a3b8' }}>{feat.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Demo Credentials Strip */}
        <div
          className="glass-dark"
          style={{
            position: 'relative',
            zIndex: 1,
            borderRadius: 12,
            padding: '12px 16px',
            fontSize: 13,
            color: '#cbd5e1',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <strong style={{ color: '#ffffff' }}>Tài khoản demo có sẵn:</strong>
          <code style={{ background: 'rgba(255,255,255,0.1)', padding: '2px 8px', borderRadius: 6, color: '#fca5a5' }}>
            vdcdninhbinh / 123456
          </code>
          <span style={{ color: '#64748b' }}>hoặc</span>
          <code style={{ background: 'rgba(255,255,255,0.1)', padding: '2px 8px', borderRadius: 6, color: '#e2e8f0' }}>
            admin / admin123
          </code>
        </div>
      </section>

      {/* Right Auth Panel */}
      <section
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '28px 36px',
          background: '#f8fafc',
        }}
      >
        {/* Top utility bar */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
          <Select
            defaultValue="vi"
            style={{ width: 142 }}
            options={[
              { value: 'vi', label: '🇻🇳 Tiếng Việt' },
              { value: 'en', label: '🇬🇧 English' },
            ]}
          />
        </div>

        {/* Centered Elevated Login Card */}
        <div style={{ width: '100%', maxWidth: 430, margin: '24px auto' }}>
          <Card
            style={{
              borderRadius: 16,
              boxShadow: '0 20px 50px rgba(15, 23, 42, 0.08)',
              border: '1px solid #e2e8f0',
              background: '#ffffff',
            }}
            styles={{ body: { padding: '36px 32px 30px' } }}
          >
            <div style={{ marginBottom: 26 }}>
              <Title level={3} style={{ marginTop: 0, marginBottom: 6, fontWeight: 700, color: '#0f172a' }}>
                Đăng nhập hệ thống
              </Title>
              <Text type="secondary" style={{ fontSize: 14 }}>
                Truy cập không gian làm việc 3DGIS Digital Twin
              </Text>
            </div>

            <Form
              layout="vertical"
              initialValues={{ username: 'vdcdninhbinh', remember: true }}
              onFinish={handleLogin}
              size="large"
            >
              <Form.Item
                name="username"
                label={<span style={{ fontWeight: 600, color: '#334155' }}>Tên đăng nhập</span>}
                rules={[{ required: true, message: 'Nhập tên đăng nhập' }]}
              >
                <Input prefix={<UserOutlined style={{ color: '#94a3b8' }} />} placeholder="vdcdninhbinh" />
              </Form.Item>

              <Form.Item
                name="password"
                label={<span style={{ fontWeight: 600, color: '#334155' }}>Mật khẩu</span>}
                rules={[{ required: true, message: 'Nhập mật khẩu' }]}
              >
                <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} placeholder="Nhập mật khẩu" />
              </Form.Item>

              <Form.Item
                label={<span style={{ fontWeight: 600, color: '#334155' }}>Mã xác thực</span>}
                required
              >
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <Form.Item
                    name="captchaCode"
                    noStyle
                    rules={[{ required: true, message: 'Nhập mã xác thực' }]}
                  >
                    <Input
                      prefix={<SafetyCertificateOutlined style={{ color: '#94a3b8' }} />}
                      placeholder="Nhập mã"
                      style={{ flex: 1 }}
                    />
                  </Form.Item>
                  <div
                    style={{
                      height: 40,
                      minWidth: 132,
                      borderRadius: 10,
                      overflow: 'hidden',
                      border: '1px solid #cbd5e1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#f8fafc',
                      padding: '0 4px',
                    }}
                    dangerouslySetInnerHTML={{ __html: captcha?.svg ?? '' }}
                  />
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={loadCaptcha}
                    title="Tải lại"
                    style={{ borderColor: '#cbd5e1', color: '#475569' }}
                  />
                </div>
              </Form.Item>

              <Form.Item name="remember" valuePropName="checked" style={{ marginBottom: 20 }}>
                <Checkbox style={{ color: '#475569' }}>Lưu mật khẩu</Checkbox>
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                block
                loading={submitting}
                className="btn-gradient-primary"
                style={{ height: 46, fontSize: 15, borderRadius: 10 }}
              >
                Đăng nhập
              </Button>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: 18,
                  paddingTop: 16,
                  borderTop: '1px solid #f1f5f9',
                }}
              >
                <Button type="link" style={{ padding: 0, fontWeight: 600 }} onClick={() => setRegisterOpen(true)}>
                  Đăng ký
                </Button>
                <Button
                  type="link"
                  style={{ padding: 0, color: '#64748b' }}
                  onClick={() => message.info('Vui lòng liên hệ quản trị viên để cấp lại mật khẩu.')}
                >
                  Quên mật khẩu?
                </Button>
              </div>
            </Form>
          </Card>
        </div>

        {/* Footer note */}
        <div style={{ textAlign: 'center', fontSize: 12, color: '#94a3b8' }}>
          © {new Date().getFullYear()} 3DGIS Digital Twin · Geodetic &amp; Cadastral Platform
        </div>
      </section>

      <Modal
        title="Đăng ký tài khoản mới"
        open={registerOpen}
        onCancel={() => setRegisterOpen(false)}
        footer={null}
      >
        <Form form={regForm} layout="vertical" onFinish={handleRegister}>
          <Form.Item name="fullName" label="Họ và tên" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="username" label="Tên đăng nhập" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, min: 6 }]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" block className="btn-gradient-primary">
            Tạo tài khoản
          </Button>
        </Form>
      </Modal>
    </div>
  );
};
