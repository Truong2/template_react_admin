import type { ReactNode } from 'react';
import { FormProvider, type DefaultValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { DATE_TIME_FORMAT, DEFAULT_SEARCH_PARAMS } from 'constant';

import { useSearchForm } from './hooks/useSearchForm';
import Button from 'components/Button';

export interface SearchPanelField<T> {
  key: keyof T;
  label?: string;
  colSpan?: number;
  render: (handlers: {
    onTextChange: () => void;
    onImmediateChange: () => void;
    setValue: (name: string, value: any) => void;
    getValues: () => T;
  }) => ReactNode;
}

export interface SearchPanelProps<T> {
  fields: SearchPanelField<T>[];
  defaultValues: T;
  resetValues?: T;
  columns?: number;
  submitText?: string;
  searchDelay?: number;
  searchParams?: T;
  containerClassName?: string;
  setSearchParams?: (values: T) => void;
}

function SearchPanel<T extends Record<string, any>>({
  fields,
  defaultValues,
  resetValues,
  columns = 4,
  submitText,
  searchDelay,
  containerClassName,
  searchParams: _searchParams,
  setSearchParams,
}: SearchPanelProps<T>) {
  const { t } = useTranslation();

  const { form, handleTextChange, immediateSearch, setValue, getValues } = useSearchForm({
    defaultValues: defaultValues as DefaultValues<T>,
    onSearch: (values: T) => {
      setSearchParams?.(values);
    },
    searchDelay,
    resetValues: (resetValues || DEFAULT_SEARCH_PARAMS) as unknown as DefaultValues<T>,
    formatDate: DATE_TIME_FORMAT,
  });

  const renderHandlers = {
    onTextChange: handleTextChange,
    onImmediateChange: immediateSearch,
    setValue: (name: string, value: any) => setValue(name as any, value),
    getValues,
  };

  const handleSubmit = form.handleSubmit(() => {
    immediateSearch();
  });

  return (
    <div className={`search-panel ${containerClassName}`}>
      <FormProvider {...form}>
        <form autoComplete='off' onSubmit={handleSubmit}>
          <div className='search-panel__grid' style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {fields.map(({ key, label, colSpan, render }) => (
              <div
                key={String(key)}
                className='search-panel__field'
                style={colSpan ? { gridColumn: `span ${colSpan}` } : undefined}
              >
                {label && <label className='search-panel__label'>{label}</label>}
                <div className='search-panel__control'>{render(renderHandlers)}</div>
              </div>
            ))}
          </div>
          <div className='search-panel__actions'>
            <Button className='search-panel__submit' variant='primary' size='large' htmlType='submit'>
              {submitText}
            </Button>
          </div>
        </form>
      </FormProvider>
    </div>
  );
}

export default SearchPanel;
