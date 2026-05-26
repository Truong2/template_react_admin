import type { FC } from 'react';

import format from 'date-fns/format';
import parseISO from 'date-fns/parseISO';

import { DATE_FORMAT, TIME_FORMAT } from 'constant';

const DateTime: FC<{ value?: string | Date; breakLine?: boolean; dateFormat?: string; timeFormat?: string }> = ({
  value,
  breakLine = true,
  dateFormat = DATE_FORMAT,
  timeFormat = TIME_FORMAT,
}) =>
  value ? (
    <>
      {format(typeof value === 'string' ? parseISO(value) : value, dateFormat)}
      {breakLine ? <br /> : ' '}
      {format(typeof value === 'string' ? parseISO(value) : value, timeFormat)}
    </>
  ) : null;

export default DateTime;
