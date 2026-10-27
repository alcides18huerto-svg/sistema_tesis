/**
 * Validadores de Formularios del Frontend
 */
const validators = {
    isEmail(value) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    },

    isUnhevalEmail(value) {
        return /^[a-zA-Z0-9_.+-]+@unheval\.edu\.pe$/i.test(value);
    },

    isStudentCode(value) {
        return /^\d{10}$/.test(value); // 10 dígitos código universitario
    },

    isTeacherCode(value) {
        return /^DOC-\d{4}$/i.test(value);
    },

    isPdfFile(file) {
        return file && (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
    }
};
