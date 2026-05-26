import type { ColumnsType } from 'antd/lib/table';
import type { SorterResult } from 'antd/lib/table/interface';
import type { Dispatch, SetStateAction } from 'react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import type { SearchContainerType } from 'components/SearchContainer';
import { TableCommon } from 'components/Table';
import { useColumnsConfig } from 'components/Table/hooks';

import ColumnWithSkeleton from './ColumnWithSkeleton';

// Custom sort interface
export interface SortConfig {
  sortField: string;
  sortType?: number | null;
}

export interface SearchTableProps<T = any, P = any> extends Omit<Partial<SearchContainerType>, 'sort' | 'setSort'> {
  total?: number;
  isLoading: boolean;
  dataSource?: T[];
  sort?: SortConfig;
  searchParams?: P;
  columns: ColumnsType<T>;
  defaultSort?: SortConfig;
  columnsText?: Record<string, string>;
  moduleKey?: string;

  setSort?: Dispatch<SetStateAction<SortConfig>>;
  setSearchParams?: Dispatch<SetStateAction<P>>;

  // Custom props
  rowKey?: string;
  tableLayout?: 'auto' | 'fixed';
  scroll?: { x?: number | string; y?: number | string };
  noDataKey?: string;
  onRowClick?: (record: T) => void;
  onRow?: (record: T) => { onClick?: () => void };

  // Extra columns
  extraColumns?: ColumnsType<T>;
  prependColumns?: ColumnsType<T>;
  size?: 'small' | 'middle' | 'large';
}

function SearchTable<T extends Record<string, any>, P extends Record<string, any>>({
  total,
  sort,
  isLoading,
  dataSource,
  searchParams,
  columns: propsColumns,
  defaultSort,
  columnsText,
  moduleKey,

  setSort,
  setSearchParams,

  // Custom props
  rowKey = 'id',
  tableLayout = 'auto',
  scroll,
  noDataKey,
  onRowClick,
  onRow,

  // Extra columns
  extraColumns = [],
  prependColumns = [],
  size = 'middle',
  ...props
}: SearchTableProps<T, P>) {
  const { t } = useTranslation();

  const sorterResult =
    sort && sort.sortField && (sort.sortType === 1 || sort.sortType === -1)
      ? ({
          field: sort.sortField,
          order: sort.sortType === 1 ? 'ascend' : 'descend',
        } as SorterResult<T>)
      : undefined;

  const { getColumnConfig } = useColumnsConfig<T, string>({
    sort: sorterResult,
    isLoading,
    columnsText: columnsText || {},
  });

  // Handle pagination change
  const handleChangePageParams = (pageNum: string | number, pageSize: number) => {
    const page = typeof pageNum === 'string' ? parseInt(pageNum, 10) : pageNum;
    if (setSearchParams) {
      setSearchParams((prev) => {
        const currentPageSize = prev?.limit || 10;
        const newPageSize = pageSize;

        const shouldResetToPage1 = currentPageSize !== newPageSize;

        return {
          ...prev,
          page: shouldResetToPage1 ? 1 : page,
          limit: newPageSize,
        };
      });
    }
  };

  // Handle sort change
  const handleChangeSortParams = (_pagination: any, _filters: any, sorter: SorterResult<T> | SorterResult<T>[]) => {
    if (!setSort) return;

    if (sorter && !Array.isArray(sorter)) {
      const fieldFromSorter = (sorter.field as string) || (sorter.columnKey as string) || '';
      const hasOrder = !!sorter.order;
      if (fieldFromSorter && hasOrder) {
        const sortType = sorter.order === 'ascend' ? 1 : -1;
        setSort({ sortField: fieldFromSorter, sortType });
        if (setSearchParams) {
          setSearchParams((prev) => {
            return {
              ...prev,
              page: 1,
            };
          });
        }
        return;
      }
    }

    // Clear sort when no order is present
    setSort({ sortField: '', sortType: undefined });
  };

  const allColumns: ColumnsType<T> = [...prependColumns, ...propsColumns, ...extraColumns];

  const activeSortField = sorterResult?.field as string | undefined;

  const finalColumns = allColumns.map((column: any) => {
    const columnKey: string | undefined = column.key ?? column.dataIndex;
    const isActive = !!activeSortField && (activeSortField === column.dataIndex || activeSortField === columnKey);
    const withSortOrder = column.sorter ? { sortOrder: isActive ? sorterResult?.order : undefined } : {};

    const base = { ...column, key: columnKey, ...withSortOrder };

    if (column.render) {
      return getColumnConfig(base);
    }

    return getColumnConfig({
      ...base,
      render: (value: any) => <ColumnWithSkeleton isLoading={isLoading}>{value}</ColumnWithSkeleton>,
    } as any);
  });

  // Handle row click
  const handleRowClick = (record: T) => {
    if (onRowClick) {
      onRowClick(record);
    }
  };

  // Default row handler
  const defaultOnRow = (record: T) => ({
    onClick: () => handleRowClick(record),
  });

  return (
    <TableCommon<T>
      current={searchParams?.page || 1}
      pageSize={searchParams?.limit || 10}
      onChangePagination={handleChangePageParams}
      onChange={handleChangeSortParams}
      total={total || dataSource?.length}
      dataSource={isLoading ? Array(10).fill({}) : dataSource}
      columns={finalColumns}
      rowKey={rowKey}
      tableLayout={tableLayout}
      scroll={scroll}
      noData={isLoading ? '' : noDataKey ? t(noDataKey) : t('common.no_data')}
      onRow={isLoading ? undefined : onRow || defaultOnRow}
      size={size}
      showPagination={!!dataSource?.length}
      {...props}
    />
  );
}

const MemoizedSearchTable = memo(SearchTable) as typeof SearchTable;
export default MemoizedSearchTable;
