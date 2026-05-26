import { Button as ButtonComponent, type ButtonProps } from 'antd';
import type { SizeType } from 'antd/es/config-provider/SizeContext';
import { cva, cx, type VariantProps } from 'class-variance-authority';
import type { FC, PropsWithChildren } from 'react';

export { default as DropdownButton } from './DropdownButton';

interface CustomButtonProps extends Omit<ButtonProps, 'variant'> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'icon' | 'text' | 'danger';
  size?: SizeType;
}

const Button: FC<PropsWithChildren<CustomButtonProps & ButtonVariantsProps>> = ({
  children,
  variant,
  size = 'middle',
  className,
  ...props
}) => {
  return (
    <ButtonComponent size={size} className={cx(ButtonVariants({ variant }), className)} {...props}>
      {children}
    </ButtonComponent>
  );
};

const ButtonVariants = cva(
  'outline-none shadow-none focus:shadow-none! focus-visible:shadow-none! active:shadow-none!',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-white focus:bg-primary! focus:text-white! border-transparent focus:border-transparent! hover:bg-primary/80! hover:text-white! disabled:bg-primary/50! disabled:text-white! disabled:border-transparent!',
        secondary:
          'bg-[#F4F5F6] text-secondary focus:bg-[#F4F5F6]! focus:text-secondary! border-[#F4F5F6] focus:border-secondary! hover:bg-[#F4F5F6]! hover:text-secondary! hover:border-[#F4F5F6]!',
        ghost:
          'bg-transparent text-primary focus:bg-transparent! focus:text-primary! border-solid border-primary focus:border-primary! hover:bg-transparent! hover:text-primary! hover:border-primary!',
        icon: '',
        text: 'bg-transparent text-gray-600 focus:bg-transparent! focus:text-gray-800! border-transparent focus:border-transparent! shadow-none',
        danger: 'text-red hover:border-red! hover:text-red!  focus:text-red! border-red focus:border-red!',
      },
    },

    defaultVariants: {
      variant: 'primary',
    },
  },
);

type ButtonVariantsProps = VariantProps<typeof ButtonVariants>;

export default Button;
