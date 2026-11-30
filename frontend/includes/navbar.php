<?php
/**
 * Navbar superior fijo. Nunca se desplaza; el scroll vive en <main>.
 */
$base_url   = (isset($is_root) && $is_root) ? '' : '../';
$role       = $_SESSION['userSession']['role']  ?? '';
$user_email = $_SESSION['userSession']['email'] ?? '';
?>
<header class="fixed top-0 right-0 left-0 lg:left-64 z-40 h-16 shrink-0
               flex items-center justify-between gap-3 px-4 sm:px-6"
        style="background-color: #14532d; border-bottom: 1.5px solid #166534;">

    <div class="min-w-0">
        <p class="truncate text-sm sm:text-base font-bold tracking-tight text-white">
            <?php echo isset($module_name) ? htmlspecialchars($module_name) : 'Portal UNHEVAL'; ?>
        </p>
    </div>

    <div class="shrink-0 flex items-center gap-2 sm:gap-3">
        <?php if ($user_email !== ''): ?>
        <div class="hidden lg:flex items-center gap-2 min-w-0">
            <div class="w-8 h-8 rounded-full bg-white/20 text-white border border-white/30
                        flex items-center justify-center text-[11px] font-bold shrink-0">
                <?php echo htmlspecialchars(strtoupper(substr($user_email, 0, 2))); ?>
            </div>
            <div class="min-w-0">
                <p class="text-xs font-semibold text-white truncate max-w-[12rem]">
                    <?php echo htmlspecialchars($user_email); ?>
                </p>
                <span class="eyebrow text-white/70"><?php echo htmlspecialchars($role); ?></span>
            </div>
        </div>
        <?php endif; ?>

        <form method="post" action="<?php echo $base_url; ?>logout.php" class="m-0">
            <input type="hidden" name="csrf_token" value="<?php echo htmlspecialchars($_SESSION['csrf_token'] ?? '', ENT_QUOTES, 'UTF-8'); ?>">
            <button type="submit" class="btn btn-sm bg-white/15 text-white border border-white/30 hover:bg-white/25">
                <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
                <span>Salir</span>
            </button>
        </form>
    </div>
</header>
