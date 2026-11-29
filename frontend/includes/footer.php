<?php $asset_prefix = (isset($is_root) && $is_root) ? '' : '../'; ?>
        </main><!-- /.scroll-area -->
    </div><!-- /.lg:pl-64 -->

    <!-- Notificaciones -->
    <div id="toastHost" class="fixed top-4 right-4 z-[100] flex-col gap-2 pointer-events-none"
         aria-live="polite" aria-atomic="true"></div>

    <!-- Utilidades de interfaz compartidas -->
    <script src="<?php echo $asset_prefix; ?>js/ui.js?v=<?php echo @filemtime(__DIR__ . '/../js/ui.js') ?: time(); ?>"></script>
    <script src="<?php echo $asset_prefix; ?>js/notifications-panel.js?v=<?php echo @filemtime(__DIR__ . '/../js/notifications-panel.js') ?: time(); ?>"></script>
    <!-- El orden de la interfaz se define en el HTML, no se reordena en runtime. -->
</body>
</html>
