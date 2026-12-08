import LicenseSettings from './LicenseSettings';
import { cleanIpcError } from '../util';
import { useStore } from '../store';
import React, { useEffect, useState } from 'react';
import { Form, Select, Input, Switch, Slider, InputNumber, Button, Typography, App as AntApp, Alert, Space, Menu, Segmented } from 'antd';
import { LLM_PRESETS, EMBEDDING_PRESETS } from '@zhicang/shared/types';
import type { LlmConfig, EmbeddingConfig } from '@zhicang/shared/types';
import { useI18n, translate, getLang, type Lang } from '../i18n';
import { SHORTCUTS, acceleratorFromKeyEvent, formatAccelerator, formatKeys } from '../shortcuts';
import type { ThemeMode } from '../theme';
import ViewHeader from './ViewHeader';

type LocalClassifyRule = {
  domains?: string[];
  keywords?: string[];
  categories?: string[];
  tags?: string[];
};

export default function SettingsView(): React.ReactElement {
  const { message } = AntApp.useApp();
  const { t, lang, setLang } = useI18n();
  const platform = typeof window !== 'undefined' && window.api ? window.api.platform : 'linux';
  const [cfg, setCfg] = useState<LlmConfig | null>(null);
  const [bridgePort, setBridgePort] = useState<number>(38121);
  const [bridgeToken, setBridgeToken] = useState<string>('');
  const [emb, setEmb] = useState<EmbeddingConfig | null>(null);
  const [autoSync, setAutoSync] = useState<{ enabled: boolean; intervalMin: number }>({
    enabled: false,
    intervalMin: 30,
  });
  const [appVersion, setAppVersion] = useState<string>('');
  const [updateText, setUpdateText] = useState<string>('');
  const license = useStore((s) => s.license);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [bridgeEnabled, setBridgeEnabled] = useState(true);
  const [bridgeState, setBridgeState] = useState('');
  const [syncError, setSyncError] = useState('');
  const [dataPath, setDataPath] = useState('');
  const [updateEnabled, setUpdateEnabled] = useState(false);
  const [updateUrl, setUpdateUrl] = useState('');
  const [available, setAvailable] = useState(false);
  const [checking, setChecking] = useState<boolean>(false);
  const [captureConfig, setCaptureConfig] = useState<{
    shortcut: string;
    defaultShortcut: string;
    status: { ok: boolean; accelerator: string; error?: 'conflict' | 'invalid' };
    closeToTray: boolean;
  } | null>(null);
  const [shortcutDraft, setShortcutDraft] = useState('');
  const [recordingShortcut, setRecordingShortcut] = useState(false);
  const [savingShortcut, setSavingShortcut] = useState(false);
  const settingsTab = useStore((s) => s.settingsTab);
  const setAppView = useStore((s) => s.setAppView);
  const themeMode = useStore((s) => s.themeMode);
  const setThemeMode = useStore((s) => s.setThemeMode);
  const categories = useStore((s) => s.categories);
  const [localClassifyEnabled, setLocalClassifyEnabled] = useState(true);
  const [localRules, setLocalRules] = useState<LocalClassifyRule[]>([]);
  const [builtinRuleCount, setBuiltinRuleCount] = useState(0);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [rulesSaving, setRulesSaving] = useState(false);
  const [classifying, setClassifying] = useState(false);

  useEffect(() => {
    window.api.settings.getLlm().then(setCfg);
    window.api.bridge.status().then((s) => {
      setBridgeEnabled(s.enabled);
      setBridgeState(s.error || (s.running ? '桥接正在运行' : '桥接未运行'));
      setBridgePort(s.port);
      setBridgeToken(s.token || '');
    });
    window.api.graph.getConfig().then(setEmb);
    window.api.sync.getConfig().then(setAutoSync);
    window.api.app.version().then(setAppVersion);
    window.api.app.dataPath().then(setDataPath);
    window.api.sync.status().then((s) => setSyncError(s.lastError));
    window.api.settings.get('update_enabled').then((v) => setUpdateEnabled(v === '1'));
    window.api.settings.get('update_url').then((v) => setUpdateUrl(v || ''));
  }, []);

  useEffect(() => {
    let active = true;
    window.api.classify.getRules().then((config) => {
      if (!active) return;
      setLocalClassifyEnabled(config.enabled);
      setLocalRules(config.rules);
      setBuiltinRuleCount(config.builtinCount);
    }).catch((error) => {
      if (active) message.error(cleanIpcError(error));
    }).finally(() => {
      if (active) setRulesLoading(false);
    });
    return () => {
      active = false;
    };
  }, [message]);

  useEffect(() => {
    let active = true;
    const off = window.api.on('capture:status', (status) => {
      setCaptureConfig((current) => current ? { ...current, status } : current);
    });
    window.api.capture.getConfig().then((config) => {
      if (!active) return;
      setCaptureConfig(config);
      setShortcutDraft(config.shortcut);
    });
    return () => {
      active = false;
      off();
    };
  }, []);

  // 订阅主进程推送的更新状态
  useEffect(() => {
    const off = window.api.on('update:status', (s: { state: string; version?: string; percent?: number; message?: string }) => {
      const tr = (key: string, vars?: Record<string, string | number>): string => translate(getLang(), key, vars);
      if (s.state === 'disabled') setUpdateText(s.message || '未配置更新源');
      else if (s.state === 'checking') setUpdateText(tr('settings.checkingUpdate'));
      else if (s.state === 'available') { setAvailable(true); setUpdateText(tr('settings.updateAvailable', { v: s.version ?? '' })); }
      else if (s.state === 'none') setUpdateText(tr('settings.upToDate'));
      else if (s.state === 'progress') setUpdateText(tr('settings.downloading', { p: s.percent ?? 0 }));
      else if (s.state === 'downloaded') setUpdateText(tr('settings.updateReady', { v: s.version ?? '' }));
      else if (s.state === 'error') {
        // 截断过长的错误信息，避免暴露原始 HTTP 响应
        const raw = s.message ?? '';
        const short = raw.length > 80 ? raw.slice(0, 80) + '…' : raw;
        setUpdateText(tr('settings.updateError', { msg: short }));
      }
      if (s.state !== 'checking' && s.state !== 'progress') setChecking(false);
    });
    return () => {
      off();
    };
  }, []);

  const checkUpdate = async (): Promise<void> => {
    setChecking(true); setAvailable(false);
    setUpdateText(t('settings.checkingUpdate'));
    try {
      const s = await window.api.app.checkUpdate();
      if (s.state === 'none') setUpdateText(t('settings.upToDate'));
      else if (s.state === 'disabled' || s.state === 'error') setUpdateText(s.message);
      else if (s.state === 'available') { setAvailable(true); setUpdateText(`发现版本 ${s.version}`); }
    } catch (e) { setUpdateText(cleanIpcError(e)); }
    finally { setChecking(false); }
  };

  const updateEmb = (patch: Partial<EmbeddingConfig>): void => setEmb((c) => (c ? { ...c, ...patch } : c));

  const update = (patch: Partial<LlmConfig>): void => setCfg((c) => (c ? { ...c, ...patch } : c));

  const setLocalEnabled = async (enabled: boolean): Promise<void> => {
    setLocalClassifyEnabled(enabled);
    try {
      await window.api.classify.setEnabled(enabled);
    } catch (error) {
      setLocalClassifyEnabled(!enabled);
      message.error(cleanIpcError(error));
    }
  };

  const saveLocalRules = async (): Promise<void> => {
    setRulesSaving(true);
    try {
      setLocalRules(await window.api.classify.setRules(localRules));
      message.success(t('classify.rulesSaved'));
    } catch (error) {
      message.error(cleanIpcError(error));
    } finally {
      setRulesSaving(false);
    }
  };

  const runLocalClassification = async (): Promise<void> => {
    setClassifying(true);
    try {
      const result = await window.api.classify.run();
      message.success(t('classify.runResult', result));
    } catch (error) {
      message.error(cleanIpcError(error));
    } finally {
      setClassifying(false);
    }
  };

  const updateRule = (index: number, patch: Partial<LocalClassifyRule>): void => {
    setLocalRules((current) => current.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)));
  };

  const setCloseToTray = async (enabled: boolean): Promise<void> => {
    if (!captureConfig) return;
    try {
      const closeToTray = await window.api.capture.setCloseToTray(enabled);
      setCaptureConfig((current) => current ? { ...current, closeToTray } : current);
    } catch (error) {
      message.error(cleanIpcError(error));
    }
  };

  const saveGlobalShortcut = async (accelerator = shortcutDraft): Promise<void> => {
    if (!captureConfig) return;
    setShortcutDraft(accelerator);
    setSavingShortcut(true);
    try {
      const status = await window.api.capture.setShortcut(accelerator);
      setCaptureConfig((current) => current
        ? { ...current, status, ...(status.ok ? { shortcut: status.accelerator } : {}) }
        : current);
      if (status.ok) {
        setRecordingShortcut(false);
        message.success(t('settings.shortcutSaved'));
      }
    } catch (error) {
      message.error(cleanIpcError(error));
    } finally {
      setSavingShortcut(false);
    }
  };

  const applyPreset = (provider: string): void => {
    const p = LLM_PRESETS[provider];
    update({ provider, baseUrl: p.baseUrl || cfg?.baseUrl || '', model: p.model || cfg?.model || '' });
  };

  const save = async (): Promise<void> => {
    if (!cfg) return;
    // 启用 AI 时校验自定义 KEY 配置完整性
    if (cfg.enabled) {
      if (!cfg.baseUrl?.trim() || !cfg.apiKey?.trim() || !cfg.model?.trim()) {
        message.error(t('settings.aiIncomplete'));
        return;
      }
      try {
        // eslint-disable-next-line no-new
        new URL(cfg.baseUrl);
      } catch {
        message.error(t('settings.baseUrlInvalid'));
        return;
      }
    }
    setSaving(true);
    try {
      if (updateEnabled) {
        const u = new URL(updateUrl);
        if (u.username || u.password || u.search || u.hash || (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)))) throw new Error('更新源必须为发行方提供的 HTTPS 地址');
      }
      if (autoSync.enabled && !license.activated) throw new Error('请先激活许可证，再开启自动同步');
      await window.api.settings.setLlm(cfg);
      const bridge = await window.api.bridge.configure({ enabled: bridgeEnabled, port: bridgePort });
      setBridgeState(bridge.running ? '桥接正在运行' : '桥接已关闭');
      if (emb) await window.api.graph.setConfig(emb);
      await window.api.sync.setConfig(autoSync);
      await window.api.settings.set('update_url', updateUrl.trim());
      await window.api.settings.set('update_enabled', updateEnabled ? '1' : '0');
      message.success(t('settings.saved'));
    } catch (e) { message.error(cleanIpcError(e)); }
    finally { setSaving(false); }
  };

  const test = async (): Promise<void> => {
    if (!cfg) return;
    setTesting(true); message.loading({ content: t('settings.testing'), key: 'test' });
    try {
      const r = await window.api.settings.testLlm(cfg);
      message.success({ content: `真实模型请求成功（${r.elapsedMs} ms）`, key: 'test' });
    } catch (e) { message.error({ content: cleanIpcError(e), key: 'test' }); }
    finally { setTesting(false); }
  };

  // --- Tab: 通用 ---
  const tabGeneral = (
    <Form layout="vertical">
      <Form.Item label={t('settings.language')}>
        <Select
          value={lang}
          onChange={(v) => setLang(v as Lang)}
          options={[
            { label: '简体中文', value: 'zh' },
            { label: 'English', value: 'en' },
          ]}
          style={{ width: 200 }}
        />
      </Form.Item>
      <Form.Item label={t('settings.theme')}>
        <Segmented
          value={themeMode}
          onChange={(value) => setThemeMode(value as ThemeMode)}
          options={[
            { label: t('settings.themeLight'), value: 'light' },
            { label: t('settings.themeDark'), value: 'dark' },
            { label: t('settings.themeSystem'), value: 'system' },
          ]}
        />
      </Form.Item>
      <Form.Item label={t('settings.closeToTray')} extra={t('settings.closeToTrayHint')}>
        <Switch
          checked={captureConfig?.closeToTray ?? false}
          disabled={!captureConfig}
          onChange={(enabled) => void setCloseToTray(enabled)}
        />
      </Form.Item>
      <Alert type="info" showIcon message="本地收藏不依赖 AI、云服务或支付配置" style={{ marginBottom: 16 }} />
      <Form.Item label="数据目录"><Typography.Text copyable style={{ wordBreak: 'break-all' }}>{dataPath}</Typography.Text></Form.Item>
      <Form.Item label="完整备份 / 恢复"><Space wrap><Button onClick={async () => { try { const r = await window.api.io.backup(); if (r) message.success('完整备份已保存：' + r.path); } catch (e) { message.error(cleanIpcError(e)); } }}>创建完整备份</Button><Button danger onClick={async () => { try { await window.api.io.restore(); } catch (e) { message.error(cleanIpcError(e)); } }}>恢复备份并重启</Button></Space><Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>完整备份含离线正文、目录、设置和可能的 API Key，请只保存到可信位置。JSON 仅用于收藏交换。恢复前自动保留当前库的安全副本。</Typography.Paragraph></Form.Item>
      <Form.Item label="发行方更新服务"><Switch checked={updateEnabled} onChange={setUpdateEnabled} /><Input style={{ marginTop: 8 }} disabled={!updateEnabled} value={updateUrl} onChange={(e) => setUpdateUrl(e.target.value)} placeholder="发行方提供的 HTTPS 更新目录，默认不启用" /><Typography.Text type="secondary">修改后先点保存，再重新打开设置检查；无更新源时明确停用，不连接原仓库。</Typography.Text></Form.Item>
      <Form.Item label={t('settings.aboutDivider')}>
        <Typography.Text>{appVersion ? `v${appVersion}` : '—'}</Typography.Text>
        <Button style={{ marginLeft: 12 }} loading={checking} onClick={checkUpdate}>
          {t('settings.checkUpdate')}
        </Button>
        {available && <Button style={{ marginLeft: 8 }} onClick={async () => { try { await window.api.app.downloadUpdate(); } catch (e) { message.error(cleanIpcError(e)); } }}>下载更新</Button>}
        {updateText && (
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8, marginBottom: 0, wordBreak: 'break-all' }}>
            {updateText}
          </Typography.Paragraph>
        )}
      </Form.Item>
    </Form>
  );

  // --- Tab: AI 配置 ---
  const tabAi = cfg ? (
    <Form layout="vertical">
      <Form.Item label={t('settings.enableAi')}>
        <Switch checked={cfg.enabled} onChange={(v) => update({ enabled: v })} />
      </Form.Item>
      <Form.Item label={t('settings.provider')}>
        <Select
          value={cfg.provider}
          onChange={applyPreset}
          options={Object.entries(LLM_PRESETS).map(([k, v]) => ({ label: v.label, value: k }))}
        />
      </Form.Item>
      <Form.Item label={t('settings.baseUrl')}>
        <Input value={cfg.baseUrl} onChange={(e) => update({ baseUrl: e.target.value })} placeholder="https://api.openai.com/v1" />
      </Form.Item>
      <Form.Item label="API Key">
        <Input.Password value={cfg.apiKey} onChange={(e) => update({ apiKey: e.target.value })} placeholder="sk-..." />
      </Form.Item>
      <Form.Item label={t('settings.modelName')}>
        <Input value={cfg.model} onChange={(e) => update({ model: e.target.value })} placeholder="gpt-4o-mini" />
      </Form.Item>
      <Form.Item label={t('settings.temperature', { t: cfg.temperature })}>
        <Slider min={0} max={1} step={0.1} value={cfg.temperature} onChange={(v) => update({ temperature: v })} />
      </Form.Item>
      <Form.Item label={t('settings.concurrency')}>
        <InputNumber min={1} max={10} value={cfg.concurrency} onChange={(v) => update({ concurrency: v ?? 3 })} />
      </Form.Item>
      <Button loading={testing} onClick={test} type="primary">{t('settings.testConn')}</Button>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8 }}>
        {t('settings.aiHint')}
      </Typography.Paragraph>
    </Form>
  ) : null;

  // --- Tab: 知识图谱 ---
  const tabGraph = emb ? (
    <Form layout="vertical">
      <Form.Item label={t('settings.embedSource')} extra={t('settings.embedSourceExtra')}>
        <Select
          value={emb.mode}
          onChange={(v) => updateEmb({ mode: v })}
          options={[
            { label: t('settings.embedLocal'), value: 'local' },
            { label: t('settings.embedApi'), value: 'api' },
            { label: t('settings.embedLexical'), value: 'lexical' },
          ]}
        />
      </Form.Item>
      {emb.mode === 'local' && (
        <Form.Item label={t('settings.localModel')}>
          <Select
            value={emb.localModel}
            onChange={(v) => updateEmb({ localModel: v })}
            options={EMBEDDING_PRESETS.map((p) => ({
              label: `${p.label}（${p.size}）`,
              value: p.value,
            }))}
          />
        </Form.Item>
      )}
      {emb.mode === 'api' && (
        <Form.Item label={t('settings.apiEmbedModel')}>
          <Input
            value={emb.apiModel}
            onChange={(e) => updateEmb({ apiModel: e.target.value })}
            placeholder="text-embedding-3-small"
          />
        </Form.Item>
      )}
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        {t('settings.graphHint')}
      </Typography.Paragraph>
    </Form>
  ) : null;

  const categoryOptions = [...new Set(categories.map((category) => category.name))].map((name) => ({
    label: name,
    value: name,
  }));
  const tabClassify = (
    <div className="zc-classify-settings">
      <Form layout="vertical">
        <Form.Item label={t('classify.enabled')} extra={t('classify.enabledHint')}>
          <Switch checked={localClassifyEnabled} onChange={(enabled) => void setLocalEnabled(enabled)} />
        </Form.Item>
        <Form.Item label={t('classify.runLabel')} extra={t('classify.runHint')}>
          <Button type="primary" loading={classifying} onClick={() => void runLocalClassification()}>
            {t('classify.runUncategorized')}
          </Button>
        </Form.Item>
        <div className="zc-classify-rules-heading">
          <div>
            <Typography.Title level={5}>{t('classify.userRules')}</Typography.Title>
            <Typography.Text type="secondary">{t('classify.builtinCount', { n: builtinRuleCount })}</Typography.Text>
          </div>
          <Space wrap>
            <Button disabled={rulesLoading} onClick={() => setLocalRules((current) => [...current, {}])}>
              {t('classify.addRule')}
            </Button>
            <Button type="primary" loading={rulesSaving} disabled={rulesLoading} onClick={() => void saveLocalRules()}>
              {t('classify.saveRules')}
            </Button>
          </Space>
        </div>
        {!rulesLoading && localRules.length === 0 ? (
          <Typography.Text className="zc-classify-no-rules" type="secondary">{t('classify.noRules')}</Typography.Text>
        ) : localRules.length > 0 ? (
          <div className="zc-classify-table-scroll">
            <div className="zc-classify-rule-table" role="table" aria-label={t('classify.userRules')}>
              <div className="zc-classify-rule-row zc-classify-rule-head" role="row">
                <span role="columnheader">{t('classify.domains')}</span>
                <span role="columnheader">{t('classify.keywords')}</span>
                <span role="columnheader">{t('classify.categories')}</span>
                <span role="columnheader">{t('classify.tags')}</span>
                <span role="columnheader" aria-label={t('classify.deleteRule')} />
              </div>
              {localRules.map((rule, index) => (
                <div className="zc-classify-rule-row" role="row" key={index}>
                  <Select
                    aria-label={t('classify.domains')}
                    mode="tags"
                    allowClear
                    tokenSeparators={[',', '，', ' ']}
                    open={false}
                    suffixIcon={null}
                    notFoundContent={null}
                    placeholder={t('classify.commaSeparated')}
                    value={rule.domains ?? []}
                    onChange={(values) => updateRule(index, { domains: values })}
                  />
                  <Select
                    aria-label={t('classify.keywords')}
                    mode="tags"
                    allowClear
                    tokenSeparators={[',', '，']}
                    open={false}
                    suffixIcon={null}
                    notFoundContent={null}
                    placeholder={t('classify.commaSeparated')}
                    value={rule.keywords ?? []}
                    onChange={(values) => updateRule(index, { keywords: values })}
                  />
                  <Select
                    aria-label={t('classify.categories')}
                    mode="multiple"
                    allowClear
                    placeholder={t('classify.selectCategory')}
                    value={rule.categories ?? []}
                    options={categoryOptions}
                    onChange={(values) => updateRule(index, { categories: values })}
                  />
                  <Select
                    aria-label={t('classify.tags')}
                    mode="tags"
                    allowClear
                    tokenSeparators={[',']}
                    placeholder={t('classify.tagsPlaceholder')}
                    value={rule.tags ?? []}
                    onChange={(values) => updateRule(index, { tags: values })}
                  />
                  <Button danger size="small" onClick={() => setLocalRules((current) => current.filter((_, i) => i !== index))}>
                    {t('classify.deleteRule')}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Form>
    </div>
  );

  // --- Tab: 网络服务 ---
  const tabNetwork = (
    <Form layout="vertical">
      <Alert type="info" showIcon message={license.activated ? '云同步授权有效' : '本地模式：云同步需先在授权页激活'} description={syncError ? '上次同步错误：' + syncError : '自动同步错误会保留在此处，不会伪装为同步成功。'} style={{ marginBottom: 16 }} />
      <Form.Item label="启用本机插件 / MCP 桥接"><Switch checked={bridgeEnabled} onChange={setBridgeEnabled} /><Typography.Paragraph type="secondary">{bridgeState}。修改端口、开关或重置令牌后即时重启桥接；旧令牌失效，插件需更新配置。</Typography.Paragraph></Form.Item>
      <Form.Item label={t('settings.autoSync')} extra={t('settings.autoSyncExtra')}>
        <Switch disabled={!license.activated && !autoSync.enabled} checked={autoSync.enabled} onChange={(v) => setAutoSync((s) => ({ ...s, enabled: v }))} />
      </Form.Item>
      {autoSync.enabled && (
        <Form.Item label={t('settings.syncInterval')}>
          <InputNumber
            min={5}
            max={1440}
            value={autoSync.intervalMin}
            onChange={(v) => setAutoSync((s) => ({ ...s, intervalMin: v ?? 30 }))}
            style={{ width: 160 }}
          />
        </Form.Item>
      )}
      <Form.Item label={t('settings.bridgePort')} extra={t('settings.bridgePortExtra')}>
        <InputNumber min={1024} max={65535} value={bridgePort} onChange={(v) => setBridgePort(v ?? 38121)} style={{ width: 160 }} />
        <Typography.Text type="secondary" style={{ marginLeft: 12, fontSize: 12 }}>
          http://127.0.0.1:{bridgePort}
        </Typography.Text>
      </Form.Item>
      <Form.Item label={t('settings.accessToken')} extra={t('settings.accessTokenExtra')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Input.Password
            readOnly
            value={bridgeToken}
            style={{ width: 280 }}
            visibilityToggle
          />
          <Button
            onClick={() => {
              navigator.clipboard.writeText(bridgeToken).then(
                () => message.success(t('settings.tokenCopied')),
                () => message.error(t('settings.copyFailed')),
              );
            }}
          >
            {t('common.copy')}
          </Button>
          <Button
            danger
            onClick={() => {
              window.api.bridge.resetToken().then((tok: string) => {
                setBridgeToken(tok);
                message.success(t('settings.tokenReset'));
              }).catch((e) => message.error(cleanIpcError(e))).finally(() => {
                window.api.bridge.status().then((s) => { setBridgeToken(s.token || ''); setBridgeState(s.error || (s.running ? '桥接正在运行' : '桥接未运行')); }).catch((e) => message.error(cleanIpcError(e)));
              });
            }}
          >
            {t('common.reset')}
          </Button>
        </div>
      </Form.Item>
    </Form>
  );

  const tabShortcuts = (
    <div className="zc-shortcuts-settings">
      <section className="zc-shortcut-group">
        <Typography.Title level={5}>{t('settings.globalShortcut')}</Typography.Title>
        <div className="zc-global-shortcut-row">
          <Typography.Text>{t('settings.quickCapture')}</Typography.Text>
          <Input
            readOnly
            value={shortcutDraft ? formatAccelerator(shortcutDraft, platform) : ''}
            placeholder={recordingShortcut ? t('settings.shortcutListening') : t('settings.shortcutDisabled')}
            onFocus={() => setRecordingShortcut(true)}
            onBlur={() => setRecordingShortcut(false)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                setShortcutDraft(captureConfig?.shortcut ?? '');
                setRecordingShortcut(false);
                event.currentTarget.blur();
                return;
              }
              if (event.key === 'Backspace') {
                event.preventDefault();
                setShortcutDraft('');
                setRecordingShortcut(false);
                return;
              }
              if (!recordingShortcut) return;
              const accelerator = acceleratorFromKeyEvent(event, platform);
              if (accelerator) {
                event.preventDefault();
                setShortcutDraft(accelerator);
                setRecordingShortcut(false);
              }
            }}
          />
          <Space wrap>
            <Button type="primary" loading={savingShortcut} disabled={!captureConfig} onClick={() => void saveGlobalShortcut()}>
              {t('common.save')}
            </Button>
            <Button loading={savingShortcut} disabled={!captureConfig} onClick={() => void saveGlobalShortcut(captureConfig?.defaultShortcut ?? '')}>
              {t('settings.shortcutRestoreDefault')}
            </Button>
            <Button loading={savingShortcut} disabled={!captureConfig} onClick={() => void saveGlobalShortcut('')}>
              {t('settings.shortcutDisable')}
            </Button>
          </Space>
        </div>
        {captureConfig?.status.error && (
          <Alert
            type="warning"
            showIcon
            message={t(
              captureConfig.status.error === 'conflict' ? 'settings.shortcutConflict' : 'settings.shortcutInvalid',
              { accel: formatAccelerator(captureConfig.status.accelerator, platform) },
            )}
          />
        )}
      </section>
      {(['global', 'list'] as const).map((group) => (
        <section className="zc-shortcut-group" key={group}>
          <Typography.Title level={5}>{t(group === 'global' ? 'settings.shortcutGroupGlobal' : 'settings.shortcutGroupList')}</Typography.Title>
          <div className="zc-shortcut-list">
            {SHORTCUTS.filter((shortcut) => shortcut.group === group).map((shortcut) => (
              <div className="zc-shortcut-item" key={shortcut.keys}>
                <Typography.Text>{lang === 'zh' ? shortcut.zh : shortcut.en}</Typography.Text>
                <kbd className="zc-shortcut-kbd">{formatKeys(shortcut.keys, platform)}</kbd>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );

  const tabItems = [
    { key: 'general', label: t('settings.tabGeneral') },
    { key: 'license', label: t('settings.tabLicense') },
    { key: 'ai', label: t('settings.tabAi') },
    { key: 'classify', label: t('settings.tabClassify') },
    { key: 'graph', label: t('settings.tabGraph') },
    { key: 'network', label: t('settings.tabNetwork') },
    { key: 'shortcuts', label: t('settings.tabShortcuts') },
  ];
  const content = settingsTab === 'license' ? <LicenseSettings />
    : settingsTab === 'ai' ? tabAi
      : settingsTab === 'classify' ? tabClassify
      : settingsTab === 'graph' ? tabGraph
        : settingsTab === 'network' ? tabNetwork
          : settingsTab === 'shortcuts' ? tabShortcuts
            : tabGeneral;

  return (
    <>
      <ViewHeader
        title={t('settings.title')}
        onBack={() => setAppView('library')}
        extra={<Button type="primary" loading={saving} onClick={() => void save()}>{t('common.save')}</Button>}
      />
      <div className="zc-settings-layout">
        <Menu
          className="zc-settings-menu"
          mode="inline"
          selectedKeys={[settingsTab]}
          items={tabItems}
          onClick={({ key }) => setAppView('settings', key)}
        />
        <div className="zc-settings-scroll">
          <div className="zc-settings-content">{content}</div>
        </div>
      </div>
    </>
  );
}
