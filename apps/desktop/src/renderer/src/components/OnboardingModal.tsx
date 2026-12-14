import React, { useEffect, useRef, useState } from 'react';
import { Modal, Button, Space, Typography, App as AntApp, Steps, Alert, Checkbox } from 'antd';
import {
  ImportOutlined,
  CodeOutlined,
  ProjectOutlined,
  BgColorsOutlined,
  ExperimentOutlined,
  SolutionOutlined,
  AppstoreOutlined,
  FolderOutlined,
} from '@ant-design/icons';
import { CATEGORY_ROLE_PRESETS } from '@zhicang/shared/types';
import { useStore } from '../store';
import { useI18n } from '../i18n';
import { cleanIpcError } from '../util';

const { Text } = Typography;

const ROLE_ICONS: Record<string, React.ReactNode> = {
  code: <CodeOutlined />,
  product: <ProjectOutlined />,
  design: <BgColorsOutlined />,
  experiment: <ExperimentOutlined />,
  solution: <SolutionOutlined />,
  appstore: <AppstoreOutlined />,
};

export default function OnboardingModal({
  open,
  onClose,
  onConfigure,
}: {
  open: boolean;
  onClose: () => void;
  onConfigure?: () => void;
}): React.ReactElement {
  const { message } = AntApp.useApp();
  const { t } = useI18n();
  const loadCategories = useStore((s) => s.loadCategories);
  const [step, setStep] = useState(0);
  const [configure, setConfigure] = useState(false);
  const [action, setAction] = useState<'preset' | 'import' | 'finish' | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const busy = action !== null;

  useEffect(() => {
    if (step > 0) primary.current?.focus();
  }, [step]);

  const finish = async (): Promise<void> => {
    if (busy) return;
    setAction('finish');
    try {
      await window.api.settings.set('onboarded', '1');
      onClose();
      if (configure) onConfigure?.();
    } catch (error) {
      message.error(cleanIpcError(error));
    } finally {
      setAction(null);
    }
  };

  const pickRole = async (roleId: string, label: string): Promise<void> => {
    if (busy) return;
    setAction('preset');
    try {
      const r: { created: number } = await window.api.categories.seedPreset(roleId);
      message.success(t('onboarding.genFor', { label, n: r?.created ?? 0 }));
      await loadCategories();
      setStep(1);
    } catch (error) {
      message.error(cleanIpcError(error));
    } finally {
      setAction(null);
    }
  };

  const importYaml = async (): Promise<void> => {
    if (busy) return;
    setAction('import');
    try {
      const r: { created: number } | null = await window.api.io.importYaml();
      if (r) {
        message.success(t('onboarding.yamlImported', { n: r.created }));
        await loadCategories();
        setStep(1);
      }
    } catch (error) {
      message.error(cleanIpcError(error));
    } finally {
      setAction(null);
    }
  };

  return (
    <Modal
      open={open}
      title="首次运行 · 设置你的智藏"
      width={760}
      maskClosable={false}
      closable={false}
      keyboard={false}
      afterOpenChange={(visible) => { if (visible) primary.current?.focus(); }}
      footer={
        <Space wrap>
          {step > 0 && <Button disabled={busy} onClick={() => setStep(step - 1)}>上一步</Button>}
          {step === 0 && <Button icon={<ImportOutlined />} disabled={busy} loading={action === 'import'} onClick={importYaml}>{t('onboarding.importYamlTree')}</Button>}
          <Button ref={primary} type="primary" disabled={busy} loading={action === 'finish'} onClick={() => step < 2 ? setStep(step + 1) : void finish()}>
            {step === 2 ? '完成并开始使用' : step === 0 ? '暂不选择，下一步' : '下一步'}
          </Button>
        </Space>
      }
    >
      <Steps size="small" current={step} items={[{ title: '分类目录' }, { title: '可选服务' }, { title: '开始使用' }]} style={{ marginBottom: 20 }} />
      {step === 0 && <><Alert type="info" showIcon message="免费开源，本地收藏无需账号或 API Key" description="收藏、搜索、标签、离线阅读、完整备份都在本机运行；外部 AI 需自行配置 Key，第三方可能收费；同步可选择自托管服务。" style={{ marginBottom: 12 }} />
      <Text type="secondary">
        {t('onboarding.desc')}
      </Text>
      <div className="zc-onboarding-presets">
        {CATEGORY_ROLE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="zc-onboarding-preset"
            disabled={busy}
            onClick={() => void pickRole(p.id, p.label)}
          >
            <span className="zc-onboarding-preset-icon" aria-hidden="true">
              {ROLE_ICONS[p.icon] ?? <FolderOutlined />}
            </span>
            <strong>{p.label}</strong>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {p.desc}
            </Text>
          </button>
        ))}
      </div></>}
      {step === 1 && <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <Alert type="info" message="AI（可选）" description="设置 → AI：选择 OpenAI 兼容服务，填写自己的 Base URL、模型和 Key，点击真实连接测试，再保存。无 Key 时明确使用本地关键词检索。" />
        <Alert type="info" message="浏览器插件 / MCP（可选）" description="设置 → 网络：开启本机桥接，复制端口与访问令牌填入扩展或 MCP 配置。令牌重置后立即失效，插件需同步更新。" />
        <Alert type="info" message="自托管同步（可选）" description="设置 → 同步账号：填写自己的 HTTPS 同步服务地址并注册/登录。账号仅用于隔离私人数据。自动同步失败会保留错误，不会当作成功。" />
        <Alert type="warning" message="无需配置更新源也可正常使用" description="默认关闭更新。只有发行方提供有效 HTTPS 更新目录时才开启，不会静默连接原仓库。" />
      </Space>}
      {step === 2 && <Space direction="vertical" size={16} style={{ width: '100%' }}><Alert type="success" message="开始建立你的本地知识库" description="Ctrl+N 新增、Ctrl+K 命令面板；支持浏览器书签/CSV/JSON 导入。设置 → 通用可创建完整备份（含设置/可能的凭据）并恢复；JSON 只是收藏交换文件。" /><Typography.Paragraph>本地数据会保留到下次启动，关闭窗口不会删除收藏。所有可选服务都可稍后在设置中配置；本向导完成后不再自动弹出。</Typography.Paragraph><Checkbox checked={configure} onChange={(e) => setConfigure(e.target.checked)}>完成后打开设置，检查数据目录与可选配置</Checkbox></Space>}
    </Modal>
  );
}
