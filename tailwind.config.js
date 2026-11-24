/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './frontend/**/*.php',
        './frontend/**/*.js',
        './frontend/**/*.html',
        '!./frontend/node_modules/**',
        '!./frontend/assets/vendor/**',
    ],
    theme: {
        extend: {
            colors: {
                /* Paleta institucional Verde + Blanco (UNHEVAL) */
                primary: {
                    DEFAULT: '#14532d', /* Bosque UNHEVAL */
                    dark: '#166534',    /* Esmeralda oscuro (hover/activo) */
                    light: '#f0fdf4',   /* Menta pálido (fondo suave) */
                },
                brand: {
                    50: '#f0fdf4',
                    100: '#bbf7d0',    /* Jade claro (bordes) */
                    600: '#14532d',
                    700: '#166534',
                },
                unheval: {
                    green: '#14532d',
                    dark: '#166534',
                    accent: '#15803d',
                    soft: '#f0fdf4',
                    border: '#bbf7d0',
                    gold: '#e5b338',
                },
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
            },
            spacing: {
                sidebar: '16rem',
                nav: '4rem',
            },
            keyframes: {
                fadeIn: {
                    from: { opacity: '0', transform: 'translateY(4px)' },
                    to: { opacity: '1', transform: 'none' },
                },
                slideIn: {
                    from: { opacity: '0', transform: 'translateX(12px)' },
                    to: { opacity: '1', transform: 'none' },
                },
            },
            animation: {
                'fade-in': 'fadeIn .25s ease-out both',
                'slide-in': 'slideIn .22s ease-out both',
            },
        },
    },
    plugins: [],
};