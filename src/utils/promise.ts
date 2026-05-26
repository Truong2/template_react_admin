/**
 * @param { Promise } promise
 * @param { Object= } errorExt - Additional Information you can pass to the err object
 * @return { Promise }
 */

export interface ErrorType extends Error {
  meta?: object | null;
}

export class CustomError implements ErrorType {
  errorCode: string | number;
  code: string;
  message: string;
  extraInfo: any;
  name: string;

  constructor(err: ErrorType) {
    const errorMeta = (err.meta || {}) as { errorCode?: number; msg?: string; code?: string; extraInfo?: any };
    const { errorCode, msg, code, extraInfo } = errorMeta;
    this.name = err.name || 'CustomError';
    this.errorCode = errorCode ?? 'E0';
    this.code = code ?? '';
    this.message = msg ?? '';
    this.extraInfo = extraInfo;
  }
}

export function to<T, U extends ErrorType = ErrorType>(
  promise: Promise<T>,
  errorExt?: object | null,
  cb?: () => void,
): Promise<[CustomError, undefined] | [null, T]> {
  return promise
    .then<[null, T]>((data: T) => [null, data])
    .catch<[CustomError, undefined]>((err: U) => {
      if (errorExt) {
        const parsedError = Object.assign({}, err, errorExt);
        return [new CustomError(parsedError), undefined];
      }

      return [new CustomError(err), undefined];
    })
    .finally(() => {
      if (typeof cb === 'function') cb();
    });
}

export default to;
