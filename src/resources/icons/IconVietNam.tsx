import type { FC, SVGProps } from 'react';

const IconVietNam: FC<SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72' {...props}>
    <path fill='#d22f27' d='M5 17h62v38H5z' />
    <path
      fill='#f1b31c'
      stroke='#f1b31c'
      strokeLinecap='round'
      strokeLinejoin='round'
      d='m28.89 47l7.303-22l6.295 21.663L25 33.61l22-.543z'
      strokeWidth='1'
    />
    <path fill='none' stroke='#000' strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M5 17h62v38H5z' />
  </svg>
);

export default IconVietNam;
