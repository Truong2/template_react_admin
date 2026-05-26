import type { FC } from 'react';

const IconDropdown: FC<{ width?: string; height?: string; color?: string }> = ({
  width = '20',
  height = '20',
  color = 'gray',
}) => (
  <svg width={width} height={height} viewBox='0 0 20 20' fill='none' xmlns='http://www.w3.org/2000/svg'>
    <path
      d='M4.42104 6.92172C4.08139 7.26174 4.08139 7.81303 4.42104 8.15305L9.34094 13.0784C9.5312 13.2688 9.78768 13.3526 10.0362 13.3297C10.2603 13.3308 10.4848 13.2458 10.6558 13.0748L15.5786 8.1524C15.9185 7.81257 15.9185 7.26161 15.5786 6.92179C15.2388 6.58196 14.6878 6.58196 14.3479 6.92179L9.99696 11.2724L5.65102 6.92172C5.31137 6.5817 4.76069 6.5817 4.42104 6.92172Z'
      fill={color}
    />
  </svg>
);

export default IconDropdown;
