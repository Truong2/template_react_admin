import type { FC } from 'react';
import type { ControllerRenderProps } from 'react-hook-form';

import { Checkbox } from 'antd';
import type { CheckboxGroupProps } from 'antd/lib/checkbox/Group';

interface IFormCheckbox {
  field?: ControllerRenderProps<any, string>;
  onChange?: (event: string[]) => void;
}

const FormCheckboxGroup: FC<CheckboxGroupProps & IFormCheckbox> = ({ field, onChange, ...props }) => {
  const handleChange = (e: string[]) => {
    field?.onChange(e);
    if (onChange) onChange(e);
  };

  return <Checkbox.Group onChange={handleChange} {...props} />;
};

export default FormCheckboxGroup;
