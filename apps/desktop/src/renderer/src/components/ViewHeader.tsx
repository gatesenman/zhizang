import React from 'react';
import { Button, Tooltip, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useI18n } from '../i18n';

export default function ViewHeader({
  title,
  extra,
  onBack,
}: {
  title: React.ReactNode;
  extra?: React.ReactNode;
  onBack: () => void;
}): React.ReactElement {
  const { t } = useI18n();
  const backLabel = t('views.back');

  return (
    <header className="zc-view-header">
      <Tooltip title={`${backLabel} (Esc)`}>
        <Button icon={<ArrowLeftOutlined />} onClick={onBack}>{backLabel}</Button>
      </Tooltip>
      <Typography.Title level={4} className="zc-view-header-title">{title}</Typography.Title>
      <div className="zc-view-header-extra">{extra}</div>
    </header>
  );
}
