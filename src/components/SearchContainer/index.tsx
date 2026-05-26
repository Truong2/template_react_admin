import {
  Children,
  cloneElement,
  type Dispatch,
  type FC,
  isValidElement,
  type PropsWithChildren,
  type SetStateAction,
} from 'react';

import type { SortConfig } from 'components/Table';

export interface SearchContainerType {
  searchParams: any;
  setSearchParams: any;
  dataSource?: any[];
  sort?: SortConfig;
  setSort?: Dispatch<SetStateAction<any>>;
  applyingColumns?: any[];
  setApplyingColumns?: Dispatch<SetStateAction<any[]>>;
}

const SearchContainer: FC<PropsWithChildren<SearchContainerType>> = ({ children, ...props }) => (
  <>
    {Children.map(children, (child) => {
      if (isValidElement(child)) {
        // Element is HTML
        if (typeof child?.type === 'string') return child;

        // Element is React Element
        return cloneElement(child, {
          ...props,
        } as any);
      }
      return null;
    })}
  </>
);

export default SearchContainer;
