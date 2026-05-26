import debounce from 'lodash/debounce';
import isEmpty from 'lodash/isEmpty';
import { useCallback, useMemo } from 'react';
import { useForm, type DefaultValues } from 'react-hook-form';

import { keepValues, stripEmptyValue } from 'utils';
import { formatDate as formatDateUtil } from 'utils/date';

export interface UseSearchFormConfig<T> {
  defaultValues: DefaultValues<T>;
  onSearch: (values: T) => void;
  searchDelay?: number;
  resetValues?: DefaultValues<T>;
  formatDate?: string;
}

export function useSearchForm<T extends Record<string, any>>({
  defaultValues,
  onSearch,
  searchDelay = 1000,
  resetValues,
  formatDate: dateFormat,
}: UseSearchFormConfig<T>) {
  const form = useForm<T>({
    defaultValues,
    mode: 'onChange',
  });

  const { watch, reset, setValue, getValues } = form;

  const normalizeValues = useCallback(
    (values: T): T => {
      const normalized: Record<string, any> = {};
      Object.entries(values as Record<string, any>).forEach(([key, value]) => {
        if (value instanceof Date) {
          normalized[key] = formatDateUtil(value, dateFormat);
        } else if (Array.isArray(value) && value.length > 0 && value[0] instanceof Date) {
          normalized[key] = value.map((d) => formatDateUtil(d as Date, dateFormat));
        } else {
          normalized[key] = value;
        }
      });
      return normalized as T;
    },
    [dateFormat],
  );

  // Debounced search for text inputs
  const debouncedSearch = useMemo(
    () =>
      debounce((values: T) => {
        onSearch(normalizeValues(values));
      }, searchDelay),
    [onSearch, searchDelay, normalizeValues],
  );

  // Immediate search for selects, dates, etc.
  const immediateSearch = useCallback(() => {
    const values = getValues();
    onSearch(normalizeValues(values));
  }, [getValues, onSearch, normalizeValues]);

  // Handle text input changes (debounced)
  const handleTextChange = useCallback(() => {
    const values = getValues();
    debouncedSearch(values);
  }, [debouncedSearch, getValues]);

  // Reset form to initial or specified values
  const resetForm = useCallback(() => {
    const valuesToReset = resetValues || defaultValues;
    reset(valuesToReset);
    onSearch(valuesToReset as T);
  }, [reset, resetValues, defaultValues, onSearch]);

  // Check if form has active filters
  const hasActiveFilters = useCallback(
    (filterKeys: string[]) => {
      const currentValues = getValues();
      const filteredValues = keepValues(currentValues, filterKeys);
      const cleanedValues = stripEmptyValue(filteredValues);
      return !isEmpty(cleanedValues);
    },
    [getValues],
  );

  return {
    form,
    handleTextChange,
    immediateSearch,
    resetForm,
    hasActiveFilters,
    setValue,
    getValues,
    watch,
  };
}
