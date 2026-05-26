/* eslint-disable react-hooks/exhaustive-deps */
import type { ColumnType, SorterResult } from 'antd/lib/table/interface';
import type { ColumnType as RcColumnType } from 'rc-table/lib/interface';
import { type ReactNode, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import ColumnWithSkeleton from '../ColumnWithSkeleton';

export const useColumnsConfig = <T, U extends string>({
  sort,
  isLoading,
  columnsText,
  applyingColumns,
  hasColumnsFilter = false,
}: {
  sort: SorterResult<T> | undefined;
  isLoading: boolean;
  columnsText: Partial<Record<U, string>>;
  applyingColumns?: any[];
  hasColumnsFilter?: boolean;
}) => {
  const { t } = useTranslation();

  const getColumnConfig = useCallback(
    ({ render, title, dataIndex, key, sorter, sortOrder, ...column }: ColumnsConfig<T>) => ({
      ...column,
      sorter,
      ...(sorter && sortOrder ? { sortOrder } : { sortOrder: sort?.field === dataIndex ? sort?.order : undefined }),
      ...(hasColumnsFilter && key && { key }),
      title: title || t(columnsText[dataIndex as U] || ''),
      dataIndex,
      render: (value: any, record: T, index: number) => (
        <ColumnWithSkeleton isLoading={isLoading}>{render?.(value, record, index) as ReactNode}</ColumnWithSkeleton>
      ),
    }),
    [isLoading, sort],
  );

  return { getColumnConfig };
};

export type ColumnsConfig<T> = {
  render: ColumnType<T>['render'];
  title?: string;
  dataIndex?: string;
  key?: string;
  sorter?: boolean;
  sortOrder?: 'ascend' | 'descend' | undefined;
} & RcColumnType<T>;
