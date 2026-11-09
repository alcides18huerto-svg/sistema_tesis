const express = require('express');
const router = express.Router();
const db = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { SECRET_KEY, authenticateToken } = require('../middleware/auth');

router.post('/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    }

    try {
        const stmt = db.prepare(`
            SELECT u.*, r.name as role_name 
            FROM users u 
            JOIN roles r ON u.role_id = r.id 
            WHERE u.username = ? OR u.email = ?
        `);
        const user = stmt.get(username, username);

        if (!user || user.status !== 'activo') {
            return res.status(401).json({ error: 'Credenciales inválidas o cuenta inactiva' });
        }

        const validPassword = bcrypt.compareSync(password, user.password_hash);
        if (!validPassword) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const tokenPayload = {
            id: user.id,
            username: user.username,
            full_name: user.full_name,
            role: user.role_name
        };

        const token = jwt.sign(tokenPayload, SECRET_KEY, { expiresIn: '8h' });

        // Registrar en auditoría
        db.prepare(`INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)`).run(
            user.id, 'LOGIN', `Inicio de sesión exitoso para ${user.username} (${user.role_name})`
        );

        res.json({
            message: 'Autenticación exitosa',
            token,
            user: tokenPayload
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/me', authenticateToken, (req, res) => {
    res.json({ user: req.user });
});

module.exports = router;
