import type { ChangeEvent, FC, FocusEvent } from 'react';
import type { ControllerRenderProps } from 'react-hook-form';

import { Input, type InputProps } from 'antd';
import cx from 'classnames';

import { LENGTH_CONSTANTS } from 'constant';

type ITextInput = {
  field?: ControllerRenderProps<any, string>;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void;
  maxLength?: number;
};

const TextInput: FC<InputProps & ITextInput> = ({
  field,
  onChange,
  onBlur,
  addonAfter,
  disabled,
  className,
  maxLength = LENGTH_CONSTANTS.MAX_LENGTH_INPUT,
  ...props
}) => {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    field?.onChange(e);
    if (onChange) onChange(e);
  };

  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    if (e.target.value.trim() !== field?.value) field?.onChange(e.target.value.trim());

    field?.onBlur();
    if (onBlur) onBlur(e);
  };

  return (
    <Input
      {...field}
      maxLength={maxLength}
      onChange={handleChange}
      onBlur={handleBlur}
      {...props}
      disabled={disabled}
      addonAfter={addonAfter ? <div>{addonAfter}</div> : ''}
      className={cx(className, {
        'addon-after': !!addonAfter,
        disabled,
      })}
    />
  );
};

export default TextInput;
