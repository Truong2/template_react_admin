import type { FC, PropsWithChildren } from 'react';
import { useSyncExternalStore } from 'react';

import { ConfigProvider } from 'antd';
import enUS from 'antd/lib/locale/en_US';
import jaJP from 'antd/lib/locale/ja_JP';
import i18n, { LANGUAGES } from 'i18n/i18n';

const AppConfigProvider: FC<PropsWithChildren> = ({ children }) => {
  const getLocale = (language: string) => {
    const languageToChange = language || i18n.language;

    switch (languageToChange) {
      case LANGUAGES.EN: {
        return enUS;
      }
      case LANGUAGES.JA: {
        return jaJP;
      }

      default: {
        return enUS;
      }
    }
  };

  const locale = useSyncExternalStore(
    (callback) => {
      i18n.on('languageChanged', callback);
      return () => i18n.off('languageChanged', callback);
    },
    () => getLocale(i18n.language),
    () => getLocale(i18n.language),
  );

  return <ConfigProvider locale={locale}>{children}</ConfigProvider>;
};

export default AppConfigProvider;
