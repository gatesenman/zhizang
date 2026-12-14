import React, { useSyncExternalStore } from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider, theme as antdTheme, App as AntApp } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import App from './App';
import { lightTheme, darkTheme } from './theme';
import { useStore } from './store';
import { I18nProvider, useI18n } from './i18n';
import './styles.css';

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

function subscribeToMotionPreference(onChange: () => void): () => void {
  motionPreference.addEventListener('change', onChange);
  return () => motionPreference.removeEventListener('change', onChange);
}

function Root(): React.ReactElement {
  const dark = useStore((s) => s.dark);
  const { lang } = useI18n();
  const reduceMotion = useSyncExternalStore(subscribeToMotionPreference, () => motionPreference.matches);
  const currentTheme = dark ? darkTheme : lightTheme;
  return (
    <ConfigProvider
      locale={lang === 'zh' ? zhCN : enUS}
      theme={{
        ...currentTheme,
        token: { ...currentTheme.token, motion: !reduceMotion },
        algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      }}
    >
      <AntApp>
        <App />
      </AntApp>
    </ConfigProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <I18nProvider>
      <Root />
    </I18nProvider>
  </React.StrictMode>,
);
