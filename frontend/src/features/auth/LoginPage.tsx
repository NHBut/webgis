import React, { useEffect, useState } from 'react';
import { Button, Card, Checkbox, Form, Input, Modal, Select, Typography, message } from 'antd';
import { LockOutlined, ReloadOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../../core/api/client';
import { useAuth } from './AuthContext';

const { Title, Text } = Typography;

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
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#eef2f7' }}>
      {/* Top Bar */}
      <header
        style={{
          height: 64,
          background: '#ffffff',
          borderBottom: '1px solid #e5e9f0',
          padding: '0 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="brand-heading" style={{ fontSize: 26, fontWeight: 700, color: '#14171a' }}>
            3<span style={{ color: '#d9232e' }}>dg</span>
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, color: '#64748b' }}>PLATFORM</span>
        </div>
        <Select
          defaultValue="vi"
          style={{ width: 135 }}
          options={[
            { value: 'vi', label: '🇻🇳 Tiếng Việt' },
            { value: 'en', label: '🇬🇧 English' },
          ]}
        />
      </header>

      {/* Main Split Content */}
      <main
        style={{
          flex: 1,
          maxWidth: 1240,
          width: '100%',
          margin: '0 auto',
          padding: '32px 24px',
          display: 'grid',
          gridTemplateColumns: '1.15fr 0.85fr',
          gap: 48,
          alignItems: 'center',
        }}
      >
        {/* Left Hero */}
        <div>
          <div className="brand-heading" style={{ fontSize: 52, fontWeight: 700, lineHeight: 1.05, marginBottom: 8 }}>
            <span style={{ color: '#14171a' }}>3D </span>
            <span style={{ color: '#d9232e' }}>GIS</span>
          </div>
          <Title level={3} style={{ marginTop: 0, color: '#334155', fontWeight: 600 }}>
            From Sky to Digital Twin
          </Title>
          <Text style={{ fontSize: 16, color: '#475569', display: 'block', marginBottom: 28, maxWidth: 520 }}>
            Nền tảng hàng đầu Việt Nam về Dữ liệu Không gian online, Biên tập địa chính 63 lớp, Bản đồ số 3D &amp; Quy chủ đất.
          </Text>
          <div
            style={{
              background: 'radial-gradient(circle at 40% 40%, #dbeafe 0%, #eff6ff 55%, transparent 75%)',
              borderRadius: 16,
              padding: 24,
              border: '1px dashed #cbd5e1',
              color: '#475569',
              fontSize: 13,
            }}
          >
            <strong>Tài khoản demo có sẵn:</strong> <code>vdcdninhbinh</code> / <code>123456</code> (hoặc <code>admin</code> / <code>admin123</code>)
          </div>
        </div>

        {/* Right Login Card */}
        <Card
          style={{
            borderRadius: 14,
            boxShadow: '0 14px 40px rgba(15, 23, 42, 0.08)',
            border: '1px solid #e2e8f0',
          }}
          styles={{ body: { padding: 32 } }}
        >
          <Title level={3} style={{ textAlign: 'center', marginTop: 0, marginBottom: 24 }}>
            Đăng nhập
          </Title>

          <Form
            layout="vertical"
            initialValues={{ username: 'vdcdninhbinh', remember: true }}
            onFinish={handleLogin}
            size="large"
          >
            <Form.Item name="username" label="Tên đăng nhập" rules={[{ required: true, message: 'Nhập tên đăng nhập' }]}>
              <Input prefix={<UserOutlined />} placeholder="vdcdninhbinh" />
            </Form.Item>

            <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, message: 'Nhập mật khẩu' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="Nhập mật khẩu" />
            </Form.Item>

            <Form.Item label="Mã xác thực" required>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Form.Item
                  name="captchaCode"
                  noStyle
                  rules={[{ required: true, message: 'Nhập mã xác thực' }]}
                >
                  <Input prefix={<SafetyCertificateOutlined />} placeholder="Nhập mã" style={{ flex: 1 }} />
                </Form.Item>
                <div
                  style={{
                    height: 40,
                    minWidth: 130,
                    borderRadius: 6,
                    overflow: 'hidden',
                    border: '1px solid #d9d9d9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#f8fafc',
                  }}
                  dangerouslySetInnerHTML={{ __html: captcha?.svg ?? '' }}
                />
                <Button icon={<ReloadOutlined />} onClick={loadCaptcha} title="Tải lại" />
              </div>
            </Form.Item>

            <Form.Item name="remember" valuePropName="checked" style={{ marginBottom: 18 }}>
              <Checkbox>Lưu mật khẩu</Checkbox>
            </Form.Item>

            <Button
              type="primary"
              htmlType="submit"
              block
              loading={submitting}
              className="btn-gradient-primary"
              style={{ height: 44 }}
            >
              Đăng nhập
            </Button>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
              <Button type="link" style={{ padding: 0 }} onClick={() => setRegisterOpen(true)}>
                Đăng ký
              </Button>
              <Button
                type="link"
                style={{ padding: 0 }}
                onClick={() => message.info('Vui lòng liên hệ quản trị viên để cấp lại mật khẩu.')}
              >
                Quên mật khẩu?
              </Button>
            </div>
          </Form>
        </Card>
      </main>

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
