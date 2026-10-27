/**
 * Sistema de Ventanas Modales Emergentes
 */
const modal = {
    open(modalId) {
        const el = document.getElementById(modalId);
        if (el) {
            el.style.display = 'flex';
            el.classList.add('animate-fade-in');
        }
    },

    close(modalId) {
        const el = document.getElementById(modalId);
        if (el) {
            el.style.display = 'none';
        }
    }
};
