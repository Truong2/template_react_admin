import { useSyncExternalStore } from 'react';

import i18n from 'i18n/i18n';

const useChangeLanguageCallback = (cb: () => void, deps: any) => {
  useSyncExternalStore(
    (callback) => {
      i18n.on('languageChanged', callback);
      return () => i18n.off('languageChanged', callback);
    },
    () => {
      cb();
      return i18n.language;
    },
    () => i18n.language,
  );
};

export default useChangeLanguageCallback;
