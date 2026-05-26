import { useCallback, useOptimistic, useState } from 'react';

export const useModal = (defaultState = false) => {
  const [open, setOpen] = useState(defaultState);
  const [optimisticOpen, addOptimisticOpen] = useOptimistic(open, (state: boolean, newState: boolean) => newState);

  const onOpenModal = useCallback(() => {
    addOptimisticOpen(true);
    setOpen(true);
  }, [addOptimisticOpen]);

  const onCloseModal = useCallback(() => {
    addOptimisticOpen(false);
    setOpen(false);
  }, [addOptimisticOpen]);

  const onToggleModal = useCallback(() => {
    const newState = !open;
    addOptimisticOpen(newState);
    setOpen(newState);
  }, [open, addOptimisticOpen]);

  return [optimisticOpen, onOpenModal, onCloseModal, setOpen, onToggleModal] as const;
};
