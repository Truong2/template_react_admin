import { type ChangeEvent, forwardRef, type ForwardRefRenderFunction, useState } from 'react';
import type { InputAttributes, NumericFormatProps } from 'react-number-format';

import { Input, type InputProps } from 'antd';
import cx from 'classnames';

import NumberFormat from 'components/NumberFormat';

import { LENGTH_CONSTANTS } from 'constant';

export type IFormNumber = Omit<NumericFormatProps<InputAttributes & InputProps>, 'onChange' | 'onPressEnter'> & {
  thousandSeparator?: boolean | string;
  onChange?: (event: ChangeEvent<HTMLInputElement>, numAsString?: string) => void;
  onPressEnter?: (event: ChangeEvent<HTMLInputElement>, numAsString?: string) => void;
};

const InputNumberFormat: ForwardRefRenderFunction<NumberFormat, IFormNumber> = ({
  maxLength = LENGTH_CONSTANTS.MAX_LENGTH_INPUT,
  addonAfter,
  addonBefore,
  className,
  disabled,
  ...props
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <NumberFormat
      customInput={Input as any}
      allowNegative={false}
      maxLength={maxLength}
      disabled={disabled}
      addonBefore={addonBefore ? <div>{addonBefore}</div> : ''}
      addonAfter={addonAfter ? <div>{addonAfter}</div> : ''}
      className={cx(className, {
        'addon-after': !!addonAfter,
        disabled,
      })}
      {...props}
      onFocus={(e: any) => {
        setFocused(true);
        if (props?.onFocus && typeof props.onFocus === 'function') props.onFocus(e);
      }}
      onBlur={(e: any) => {
        setFocused(false);
        if (props?.onBlur && typeof props.onBlur === 'function') props.onBlur(e);
      }}
      thousandSeparator={focused ? '' : props?.thousandSeparator}
    />
  );
};

const InputNumberFormatRef = forwardRef(InputNumberFormat);
export default InputNumberFormatRef;
