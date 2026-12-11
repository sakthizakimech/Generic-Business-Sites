import forms from '@tailwindcss/forms'

/** Each trader's brand colour is set at runtime through the --brand CSS variable. */
export default {
  content: ["./client/index.html", "./client/src/**/*.{vue,js}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
          dark: 'rgb(var(--brand-dark) / <alpha-value>)',
          light: 'rgb(var(--brand-light) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      maxWidth: { site: '1200px' },
    },
  },
  plugins: [forms],
}
