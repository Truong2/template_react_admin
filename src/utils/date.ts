import { format as formatFn } from 'date-fns';

import { DATE_TIME_FORMAT_2 } from 'constant';

const ISO_8601 = 'yyyy-MM-dd HH:mm:ssXXX';

//Placeholder for the value new Date(). Because only calculate the new Date() value and send to BE when user click submit.
export const NOW_VALUE_PLACEHOLDER = '0';

export const convertToISOString = (date: Date | null) => (date ? date.toISOString() : '');

export const formatDate = (date: Date | null, format: string = ISO_8601) => (date ? formatFn(date, format) : '');

export const differenceInSecond = (endDate: string | Date, startDate: string | Date) =>
  Math.floor(new Date(endDate).getTime() / 1000) - Math.floor(new Date(startDate).getTime() / 1000);

export const formatDateTimestamp = (date: string | null, format: string = DATE_TIME_FORMAT_2) =>
  date ? formatFn(new Date(date), format) : '';
