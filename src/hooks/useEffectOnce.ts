import { useInsertionEffect, useRef } from 'react';

export const useEffectOnce = (effect: () => void | (() => void)) => {
  const destroyFunc = useRef<void | (() => void) | null>(null);
  const effectCalled = useRef(false);

  useInsertionEffect(() => {
    if (!effectCalled.current) {
      destroyFunc.current = effect();
      effectCalled.current = true;
    }

    return () => {
      if (destroyFunc.current) {
        destroyFunc.current();
      }
    };
  }, [effect]);
};
