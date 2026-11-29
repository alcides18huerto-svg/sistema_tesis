<?php
/**
 * Compatibilidad: la opción "Cargar Tesis" se eliminó.
 * El tesista ya sube sus documentos; Secretaría solo verifica y deriva.
 * Cualquier enlace/bookmark antiguo redirige a la bandeja de expedientes.
 */
header('Location: expedientes.php', true, 302);
exit;
