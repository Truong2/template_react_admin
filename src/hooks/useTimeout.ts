import { useCallback, useEffect, useRef } from 'react';

export function useTimeout(callback: Function, timeout = 0) {
  const timeoutId = useRef<null | number>(null);

  const start = useCallback(
    <T>(overrideTimeout = 0, ...args: T[]): void => {
      if (timeoutId.current) {
        clearTimeout(timeoutId.current);
      }
      timeoutId.current = setTimeout(args?.length > 0 ? () => callback(...args) : callback, timeout || overrideTimeout);
    },
    [callback, timeout],
  );

  const stop = useCallback((): void => {
    if (timeoutId.current) {
      clearTimeout(timeoutId.current);
      timeoutId.current = null;
    }
  }, []);

  const restart = useCallback((): void => {
    stop();
    start();
  }, [start, stop]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return { start, stop, restart };
}
