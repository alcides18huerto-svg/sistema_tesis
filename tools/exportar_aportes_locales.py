"""Adjunta aportes ya presentes en HEAD usando solo objetos Git locales."""
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
AUTHOR = "brayansilvabasilio"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def blob(revision, name):
    result = subprocess.run(
        ["git", "show", f"{revision}:{name}"], cwd=ROOT,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    return result.stdout if result.returncode == 0 else None


def public_source(name):
    p = Path(name)
    if any(part in {"cache", ".git", "venv", "node_modules"} for part in p.parts):
        return False
    if p.name.startswith(".env") and p.name != ".env.example":
        return False
    if p.suffix.lower() in {".log", ".dump", ".db", ".sqlite", ".sqlite3"}:
        return False
    return not name.startswith("backend/uploads/") or name.startswith("backend/uploads/templates/")


def main():
    commits = git(
        "log", "HEAD", "--no-merges", f"--author={AUTHOR}", "--format=%H",
    ).decode().splitlines()
    if not commits:
        raise SystemExit("No hay commits de ese autor integrados en el HEAD local.")
    out = ROOT / "entregables"
    out.mkdir(exist_ok=True)
    latest = {}
    records = []
    patches = {}
    for commit in commits:
        subject = git("show", "-s", "--format=%s", commit).decode("utf-8").strip()
        names = git(
            "diff-tree", "--root", "--no-commit-id", "--name-only", "-r", commit,
        ).decode("utf-8").splitlines()
        # No adjuntar parches que incluyan archivos privados.
        if any(not public_source(name) for name in names):
            raise SystemExit(f"El commit {commit[:7]} requiere revisión de privacidad antes de exportarlo.")
        for name in names:
            latest.setdefault(name, commit)
        records.append({"commit": commit, "asunto": subject, "archivos": names})
        patches[commit] = git("show", "--format=fuller", "--binary", "--no-ext-diff", commit, "--")
    changed = set(git("diff", "--name-only", "HEAD").decode("utf-8").splitlines())
    inventory = []
    zip_path = out / "APORTES_BRAYAN_LOCAL.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as archive:
        for commit, data in patches.items():
            archive.writestr(f"parches/{commit[:7]}.patch", data)
        for name, commit in sorted(latest.items()):
            historical = blob(commit, name)
            tracked_now = blob("HEAD", name)
            working = ROOT / name
            entry = {
                "archivo": name, "ultimo_aporte_del_autor": commit,
                "existe_en_HEAD": tracked_now is not None,
                "modificado_localmente": name in changed,
            }
            if historical is not None:
                archive.writestr(f"ultimo_aporte_historico/{name}", historical)
                entry["sha256_historico"] = hashlib.sha256(historical).hexdigest()
            if tracked_now is not None and working.is_file():
                current = working.read_bytes()
                archive.writestr(f"actual_integrado/{name}", current)
                entry["sha256_actual"] = hashlib.sha256(current).hexdigest()
            inventory.append(entry)
        manifest = {
            "autor": AUTHOR, "head_local": git("rev-parse", "HEAD").decode().strip(),
            "consulta_remota": False,
            "alcance": "Commits no merge del autor alcanzables desde HEAD; no verifica cambios remotos nuevos.",
            "commits": records, "archivos": inventory,
        }
        archive.writestr("MANIFIESTO.json", json.dumps(manifest, ensure_ascii=False, indent=2))
        readme = (
            "# Aportes del compañero disponibles localmente\n\n"
            f"Autor Git: `{AUTHOR}`. Se identificaron {len(commits)} commits no merge ya integrados "
            f"en HEAD y {len(inventory)} rutas modificadas por ese autor.\n\n"
            "No se consultó ni se descargó información de GitHub.\n\n"
            "## Contenido\n\n"
            "- `parches/`: cambios originales de cada commit.\n"
            "- `ultimo_aporte_historico/`: última versión que dejó ese autor por archivo, "
            "aunque después haya sido renombrado o eliminado.\n"
            "- `actual_integrado/`: versión actual de los archivos todavía presentes en HEAD, "
            "incluyendo las correcciones locales posteriores. No todo su contenido es atribuible al compañero.\n"
            "- `MANIFIESTO.json`: revisión, rutas, modificaciones locales y huellas SHA-256.\n\n"
            "**No copiar las versiones históricas encima del proyecto ni ejecutar sus SQL automáticamente.** "
            "No es un instalador completo ni un paquete certificado para producción. "
            "Los archivos eliminados o renombrados se conservan solo como evidencia histórica.\n\n"
            "## Commits integrados\n\n| Commit | Asunto |\n|---|---|\n"
            + "\n".join(f"| `{r['commit'][:7]}` | {r['asunto']} |" for r in records)
            + "\n\n## Inventario de archivos\n\n| Ruta | Último aporte | Versión actual adjunta | Modificación local |\n|---|---|---|---|\n"
            + "\n".join(
                f"| `{r['archivo']}` | `{r['ultimo_aporte_del_autor'][:7]}` | "
                f"{'Sí' if 'sha256_actual' in r else 'No; ruta histórica'} | "
                f"{'Sí' if r['modificado_localmente'] else 'No'} |"
                for r in inventory
            ) + "\n"
        )
        archive.writestr("LEEME.md", readme)
    (out / "APORTES_BRAYAN_LOCAL.md").write_text(readme, encoding="utf-8")
    with zipfile.ZipFile(zip_path) as archive:
        assert archive.testzip() is None
    print(f"Paquete local: {zip_path}")
    print(f"{len(commits)} commits; {len(inventory)} rutas; sin acceso a repositorios remotos.")


if __name__ == "__main__":
    main()
