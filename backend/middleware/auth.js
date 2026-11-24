// CÓDIGO LEGACY (Node/Express): el backend oficial es Flask.
// Se mantiene solo como referencia histórica; no se despliega.
// Nunca incluir secretos en el código fuente: la clave viene del entorno.
const jwt = require('jsonwebtoken');
const SECRET_KEY = process.env.JWT_SECRET_KEY || process.env.JWT_SECRET;
if (!SECRET_KEY) {
    throw new Error('JWT_SECRET_KEY no configurada (backend legacy)');
}

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Token de autenticación requerido' });
    }

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Token inválido o caducado' });
        }
        req.user = user;
        next();
    });
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Acceso denegado: Permisos institucionales insuficientes' });
        }
        next();
    };
}

module.exports = { authenticateToken, requireRole, SECRET_KEY };
