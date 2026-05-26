/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontSize: {
        xs: '14px',
        sm: '16px',
        base: '18px',
        xl: '20px',
        '2xl': '26px',
        '3xl': '34px',
        '4xl': '42px',
        '5xl': '56px',
        '6xl': '70px',
      },
      lineHeight: {
        base: '150%',
        xl: '120%',
      },
      boxShadow: {
        sm: '0px 2px 12px -4px rgba(22, 34, 51, 0.08)',
        DEFAULT: '0px 4px 16px -4px rgba(22, 34, 51, 0.08)',
        xl: '0px 6px 24px -4px rgba(22, 34, 51, 0.12)',
      },
      colors: {
        primary: '#2ECC71',
        primary_2: '#88CC00',
        primary_3: '#FF3823',
        'border-color': '#adadad',
      },
    },
  },
  plugins: [],
};

