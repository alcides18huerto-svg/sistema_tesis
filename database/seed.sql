-- =============================================================
-- SEED SQL - DATOS INICIALES SISTEMA DE TESIS UNHEVAL
-- =============================================================
-- Este archivo solo contiene datos ESTÁTICOS/NORMATIVOS y la única
-- cuenta inicial del sistema: el ADMINISTRADOR.
-- Todas las demás cuentas (secretaría, docentes, estudiantes) se crean
-- desde el panel del Administrador en "Gestión de Usuarios".
--
-- SEGURIDAD: la contraseña del admin inicial es TEMPORAL y solo debe
-- usarse en el primer acceso local. Cámbiala de inmediato desde
-- "Gestión de Usuarios" (mínimo 8 caracteres). No la publiques.

-- 1. Roles (datos estáticos del sistema)
INSERT INTO roles (id, name, description) VALUES
(1, 'ADMINISTRADOR', 'Administrador general del sistema con acceso total'),
(2, 'SECRETARIA', 'Secretaría académica responsable de expedientes y jurados'),
(3, 'DOCENTE', 'Docente ordinario o contratado que actúa como jurado/asesor'),
(4, 'ESTUDIANTE', 'Tesista o egresado que registra y sustenta su tesis')
ON CONFLICT (id) DO NOTHING;

-- 2. Única cuenta inicial: Administrador
-- Credenciales temporales de primer arranque:
--   usuario:    admin@unheval.edu.pe
--   contraseña: admin123
-- CAMBIAR esta contraseña tras el primer login (mínimo 8 caracteres).
-- El hash debe generarse con Werkzeug:
--   python -c "from werkzeug.security import generate_password_hash; print(generate_password_hash('admin123'))"
INSERT INTO users (id, email, password_hash, first_name, last_name, role_id, is_active) VALUES
(1, 'admin@unheval.edu.pe', 'scrypt:32768:8:1$crpb7JCUXtEXi4ip$8bbcf5882540e86bf5dd5f384a1fbb55bed837b12b1a6f12603fdeec61ee49d893433071e2872aa0ee07e2a6eaf840623a21c04b91a141d00f059bbfda23c5ca', 'Administrador', 'UNHEVAL', 1, true)
ON CONFLICT (id) DO UPDATE
    SET password_hash = EXCLUDED.password_hash,
        is_active = true,
        failed_attempts = 0,
        locked_until = NULL,
        suspended_at = NULL;

-- 3. Feriados 2026 (Motor de cálculo de días hábiles normativo)
INSERT INTO holidays (date, description) VALUES
('2026-01-01', 'Año Nuevo'),
('2026-04-02', 'Jueves Santo'),
('2026-04-03', 'Viernes Santo'),
('2026-05-01', 'Día del Trabajo'),
('2026-06-29', 'San Pedro y San Pablo'),
('2026-07-28', 'Fiestas Patrias'),
('2026-07-29', 'Fiestas Patrias'),
('2026-08-06', 'Batalla de Junín'),
('2026-08-30', 'Santa Rosa de Lima'),
('2026-10-08', 'Combate de Angamos'),
('2026-11-01', 'Día de Todos los Santos'),
('2026-12-08', 'Inmaculada Concepción'),
('2026-12-09', 'Batalla de Ayacucho'),
('2026-12-25', 'Navidad')
ON CONFLICT (date) DO NOTHING;
