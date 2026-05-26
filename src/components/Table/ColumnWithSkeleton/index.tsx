import { Skeleton } from 'antd';
import type { FC, PropsWithChildren } from 'react';

const ColumnWithSkeleton: FC<PropsWithChildren<{ isLoading: boolean }>> = ({ isLoading, children }) => {
  if (isLoading) return <Skeleton.Input />;

  return <>{children}</>;
};

export default ColumnWithSkeleton;
