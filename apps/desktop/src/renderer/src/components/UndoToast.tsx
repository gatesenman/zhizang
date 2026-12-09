import React, { useEffect } from 'react';
import { App as AntApp, Button } from 'antd';
import { useStore } from '../store';
import { useI18n } from '../i18n';

export default function UndoToast(): React.ReactElement | null {
  const { message } = AntApp.useApp();
  const { t } = useI18n();
  const notice = useStore((state) => state.undoNotice);
  const undo = useStore((state) => state.undo);

  useEffect(() => {
    if (!notice) {
      message.destroy('zc-undo');
      return;
    }
    const text = notice.kind === 'trash'
      ? t('undo.trash', { count: notice.count })
      : notice.kind === 'move'
        ? t('undo.move', { count: notice.count })
        : notice.kind === 'tag'
          ? t('undo.tag', { count: notice.count })
          : notice.kind === 'favorite'
            ? t(notice.detail && 'favorite' in notice.detail && !notice.detail.favorite
              ? 'undo.favoriteOff'
              : 'undo.favoriteOn', { count: notice.count })
            : t(notice.detail && 'readState' in notice.detail && notice.detail.readState === 'unread'
              ? 'undo.unread'
              : 'undo.read', { count: notice.count });
    const onUndo = async (): Promise<void> => {
      try {
        const result = await undo(notice.id);
        if (result) message.success(t('undo.applied', { count: result.count }));
        else message.info(t('undo.latestOnly'));
      } catch (error) {
        message.error(String(error instanceof Error ? error.message : error));
      }
    };
    message.open({
      key: 'zc-undo',
      duration: 6,
      content: (
        <span>
          {text}{' '}
          <Button type="link" size="small" onClick={() => void onUndo()}>
            {t('undo.button')}
          </Button>
        </span>
      ),
    });
    return () => message.destroy('zc-undo');
  }, [message, notice, t, undo]);

  return null;
}
