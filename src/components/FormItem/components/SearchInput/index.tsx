import type React from 'react';
import type { ControllerRenderProps } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button, Input } from 'antd';
import type { SearchProps } from 'antd/lib/input';

import { LENGTH_CONSTANTS } from 'constant';
import { IconSearch } from 'resources/icons';

const { Search } = Input;

interface ISearchInput {
  field?: ControllerRenderProps<any, string>;
  onBlur?: () => void;
  onSearch?: () => void;
  onChange?: () => void;
}

const SearchInput: React.FC<SearchProps & ISearchInput> = ({
  field,
  onBlur,
  onSearch,
  onChange,
  placeholder = '',
  ...props
}) => {
  const { t } = useTranslation();

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const value = e.target.value;
    let processedValue = value;

    // If value contains only digits (after removing spaces), trim spaces in the middle
    if (/^\d+$/.test(value.replace(/\s+/g, ''))) {
      processedValue = value.replace(/\s+/g, '');
    }

    if (processedValue !== field?.value) field?.onChange(processedValue);

    field?.onBlur();
    if (onBlur) onBlur();
  };

  const handleSearch = (
    value: string,
    e?: React.ChangeEvent<HTMLInputElement> | React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLInputElement>,
  ) => {
    e?.preventDefault();

    field?.onChange(value.replace(/\s+/g, ''));

    if (onSearch) onSearch();
  };

  const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    field?.onChange(e);
    if (onChange) onChange(e);
  };

  return (
    <Search
      maxLength={LENGTH_CONSTANTS.MAX_LENGTH_INPUT}
      {...field}
      enterButton={<Button type='text' icon={<IconSearch />} htmlType='button' />}
      {...props}
      onSearch={handleSearch}
      onBlur={handleBlur}
      onChange={handleOnChange}
      placeholder={t(placeholder) as string}
    />
  );
};

export default SearchInput;
