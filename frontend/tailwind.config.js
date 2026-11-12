/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './**/*.php',
        './**/*.js',
        './**/*.html',
        '!./node_modules/**',
        '!./assets/vendor/**',
    ],
    theme: {
        extend: {
            colors: {
                primary: {
                    DEFAULT: '#2563eb',
                    dark: '#1d4ed8',
                    light: '#eff6ff',
                },
                brand: {
                    50: '#eff6ff',
                    100: '#dbeafe',
                    600: '#2563eb',
                    700: '#1d4ed8',
                },
                unheval: {
                    green: '#00703c',
                    dark: '#004d28',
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

