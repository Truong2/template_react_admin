import type { FC } from 'react';
import type { ControllerRenderProps } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import generatePicker from 'antd/es/date-picker/generatePicker';
import type { PickerProps } from 'antd/lib/date-picker/generatePicker';
import dateFnsGenerateConfig from 'rc-picker/lib/generate/dateFns';

import { DEFAULT_SEARCH_DATE_FORMAT } from 'constant';
import { CalendarIcon } from 'resources/icons';

const DatePicker = generatePicker<Date>(dateFnsGenerateConfig);

interface IFormDatePicker {
  field?: ControllerRenderProps<any, string>;
  onChange?: (value: Date | null) => void;
}

const FormDatePicker: FC<PickerProps<Date> & IFormDatePicker> = ({
  field,
  onChange,
  placeholder = 'common.select_date',
  ...props
}) => {
  const { t } = useTranslation();

  const handleChange = (value: Date | Date[] | null, dateString?: string | string[]) => {
    const dateValue = Array.isArray(value) ? value[0] : value;
    field?.onChange(dateValue);

    if (onChange) onChange(dateValue);
  };

  return (
    <DatePicker
      inputReadOnly
      format={DEFAULT_SEARCH_DATE_FORMAT}
      placeholder={t(placeholder) as string}
      {...{ showNow: false }}
      {...props}
      value={field?.value as Date | null}
      onChange={handleChange}
      suffixIcon={<CalendarIcon />}
    />
  );
};

export default FormDatePicker;
