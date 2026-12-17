import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import './styles/global.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#d9232e',
          colorInfo: '#0f172a',
          colorBgLayout: '#f8fafc',
          colorBgContainer: '#ffffff',
          colorBorderSecondary: '#e2e8f0',
          colorText: '#0f172a',
          colorTextSecondary: '#475569',
          borderRadius: 10,
          borderRadiusLG: 14,
          borderRadiusSM: 8,
          fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
          boxShadowSecondary: '0 10px 30px rgba(15, 23, 42, 0.08)',
        },
        components: {
          Button: {
            fontWeight: 600,
            controlHeight: 38,
          },
          Card: {
            borderRadiusLG: 14,
          },
          Input: {
            controlHeight: 40,
          },
          Select: {
            controlHeight: 40,
          },
          Menu: {
            darkItemBg: '#0f172a',
            darkSubMenuItemBg: '#0b1120',
            darkItemSelectedBg: '#d9232e',
            darkItemSelectedColor: '#ffffff',
            darkItemHoverBg: 'rgba(255, 255, 255, 0.08)',
            darkItemColor: '#cbd5e1',
            itemBorderRadius: 8,
          },
        },
      }}
    >
      <App />
    </ConfigProvider>
  </React.StrictMode>,
);
