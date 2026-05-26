import { Collapse, Tooltip } from 'antd';
import { useState, type ReactNode } from 'react';
import { FormProvider, type DefaultValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import Button from 'components/Button';
import FormItem from 'components/FormItem';
import SearchInput from 'components/FormItem/components/SearchInput';
import { DATE_TIME_FORMAT, DEFAULT_SEARCH_PARAMS, LENGTH_CONSTANTS } from 'constant';
import { IconFilter, IconReset } from 'resources/icons';

import { useSearchForm } from './hooks/useSearchForm';

export interface SearchFieldConfig<T> {
  key: keyof T;
  render: (handlers: {
    onTextChange: () => void;
    onImmediateChange: () => void;
    setValue: (name: string, value: any) => void;
    getValues: () => T;
  }) => ReactNode;
}

export interface SearchBarProps<T> {
  searchKey: keyof T;
  searchPlaceholder?: string;
  defaultValues: T;
  resetValues?: T;
  filterFields?: SearchFieldConfig<T>[];
  extraActions?: ReactNode;
  mainSearchActions?: SearchFieldConfig<T>[];
  searchDelay?: number;
  searchParams?: T;
  setSearchParams?: (values: T) => void;
}

function SearchBar<T extends Record<string, any>>({
  searchKey,
  searchPlaceholder = 'Search...',
  defaultValues,
  resetValues,
  filterFields = [],
  extraActions,
  mainSearchActions,
  searchDelay,
  searchParams: _searchParams,
  setSearchParams,
}: SearchBarProps<T>) {
  const { t } = useTranslation();
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);

  const { form, handleTextChange, immediateSearch, resetForm, hasActiveFilters, setValue, getValues } = useSearchForm({
    defaultValues: defaultValues as DefaultValues<T>,
    onSearch: (values: T) => {
      setSearchParams?.(values);
    },
    searchDelay,
    resetValues: (resetValues || DEFAULT_SEARCH_PARAMS) as unknown as DefaultValues<T>,
    formatDate: DATE_TIME_FORMAT,
  });

  const filterKeys = filterFields.map((field) => field.key as string);
  const hasFilters = hasActiveFilters(filterKeys);

  const toggleFilter = () => {
    setIsFilterExpanded(!isFilterExpanded);
  };

  const renderHandlers = {
    onTextChange: handleTextChange,
    onImmediateChange: immediateSearch,
    setValue: (name: string, value: any) => setValue(name as any, value),
    getValues,
  };

  return (
    <div className='pb-[16px]'>
      <FormProvider {...form}>
        <form autoComplete='off' className='form-container'>
          <div className='flex items-center justify-between gap-[18px]'>
            {/* Left side - Search and Filters */}
            <div className='flex items-center gap-2 flex-1'>
              {/* Main Search Input */}
              <FormItem
                name={searchKey as string}
                containerClassName='lg:max-w-[340px] xl:max-w-[350px] flex-1 2xl:max-w-[470px]'
              >
                <SearchInput
                  placeholder={searchPlaceholder}
                  onChange={handleTextChange}
                  maxLength={LENGTH_CONSTANTS.MAX_LENGTH_INPUT}
                />
              </FormItem>

              {/* Main Search Actions (like exchange selector, etc.) */}
              {mainSearchActions && (
                <div className='flex-1 flex items-center gap-3 flex-wrap'>
                  {mainSearchActions.map(({ key, render }) => (
                    <div key={String(key)} className='filter-field flex-1 min-w-0'>
                      {render(renderHandlers)}
                    </div>
                  ))}
                </div>
              )}

              {/* Filter Toggle Button */}
              {filterFields.length > 0 && (
                <Tooltip title={t('common.expand_filter')}>
                  <Button
                    size='large'
                    variant='icon'
                    className='form-button button-filter w-full'
                    onClick={toggleFilter}
                  >
                    {hasFilters && <div className='w-[8px] h-[8px] rounded-[50%] bg-red absolute top-2 right-2' />}
                    <IconFilter className={hasFilters ? 'text-primary' : 'text-neutral700'} />
                    <span className={`${hasFilters ? 'text-primary' : 'text-neutral900'} content-13`}>
                      {t('common.filters')}
                    </span>
                  </Button>
                </Tooltip>
              )}

              {/* Reset Button */}
              <Button variant='icon' className='form-button button-reset' onClick={resetForm}>
                <IconReset />
                <span className='text-neutral900 content-13'>{t('common.reset')}</span>
              </Button>
            </div>

            {/* Right side - Extra Actions */}
            {extraActions && <div className='flex items-center gap-[18px]'>{extraActions}</div>}
          </div>

          {/* Expandable Filter Panel */}
          {filterFields.length > 0 && (
            <Collapse
              ghost
              activeKey={isFilterExpanded ? ['filters'] : []}
              className='search-container-filter'
              items={[
                {
                  key: 'filters',
                  label: null,
                  children: (
                    <div className='flex items-center gap-3 flex-wrap'>
                      {filterFields.map(({ key, render }, index) => (
                        <div key={String(key)} className='filter-field flex-1 min-w-0'>
                          {render(renderHandlers)}
                        </div>
                      ))}
                    </div>
                  ),
                  showArrow: false,
                },
              ]}
            />
          )}
        </form>
      </FormProvider>
    </div>
  );
}

export default SearchBar;
