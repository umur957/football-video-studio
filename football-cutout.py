"""Local optional portrait background removal. Never edits the original portrait."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import uuid

SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")
EXTS = ("jpg", "jpeg", "png", "webp")


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def safe_dir(path):
    if path.is_symlink() or not path.is_dir():
        raise ValueError(f"Geçersiz klasör: {path.name}")
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("job")
    parser.add_argument("--player", help="Tek oyuncunun klasör adı")
    parser.add_argument("--replace", action="store_true", help="Yalnızca türetilmiş cutout dosyasını yeniden oluştur")
    args = parser.parse_args()
    if not SLUG.fullmatch(args.job) or (args.player and not SLUG.fullmatch(args.player)):
        raise ValueError("Geçersiz proje/oyuncu adı")
    root = Path(__file__).resolve().parent
    job = safe_dir(safe_dir(root / "uretim") / args.job)
    project = json.loads((job / "football.json").read_text(encoding="utf-8-sig"))
    folders = list(project["players"])
    if args.player:
        if args.player not in folders:
            raise ValueError("Oyuncu projede bulunamadı")
        folders = [args.player]
    try:
        from PIL import Image, ImageOps
        from rembg import new_session, remove
    except ImportError as e:
        raise RuntimeError('Ayrı ortamda rembg[cpu] kurulmalı (Python 3.11 için 2.0.71).') from e
    session = None
    done = skipped = errors = 0
    for folder in folders:
        try:
            if not SLUG.fullmatch(folder):
                raise ValueError("Geçersiz oyuncu klasörü")
            d = safe_dir(safe_dir(job / "players") / folder)
            src = next((d / f"portrait.{ext}" for ext in EXTS if (d / f"portrait.{ext}").is_file() and not (d / f"portrait.{ext}").is_symlink()), None)
            if src is None:
                print(f"{folder}: portre eksik, atlandı", flush=True)
                skipped += 1
                continue
            dst, manifest = d / "portrait-cutout.png", d / "portrait-cutout.json"
            if dst.is_symlink() or manifest.is_symlink():
                raise ValueError("Türetilmiş dosya bağlantı olamaz")
            if not args.replace and (dst.exists() or manifest.exists()):
                print(f"{folder}: türetilmiş dosya mevcut, atlandı", flush=True)
                skipped += 1
                continue
            source_hash = digest(src)
            if session is None:
                session = new_session("u2netp", providers=["CPUExecutionProvider"])
            with Image.open(src) as opened:
                image = ImageOps.exif_transpose(opened).convert("RGB")
                image.thumbnail((1800, 1800))
                result = remove(image, session=session).convert("RGBA")
            alpha = result.getchannel("A")
            bbox = alpha.point(lambda value: 255 if value > 24 else 0).getbbox()
            if bbox is None or alpha.getextrema()[0] > 240:
                raise ValueError("Güvenilir bir saydam maske oluşmadı")
            # Trim transparent margins while retaining the edge of the subject.
            x0, y0, x1, y1 = bbox
            pad = max(4, int(max(x1-x0, y1-y0)*.025))
            result = result.crop((max(0,x0-pad),max(0,y0-pad),min(result.width,x1+pad),min(result.height,y1+pad)))
            if result.width < 32 or result.height < 32:
                raise ValueError("Kesit çok küçük")
            tag = uuid.uuid4().hex
            tmp = d / f".cutout-{tag}.png"
            tm = d / f".cutout-{tag}.json"
            try:
                result.save(tmp, format="PNG")
                if digest(src) != source_hash:
                    raise ValueError("Kaynak değişti; yeniden çalıştır")
                tm.write_text(json.dumps({"source":src.name,"sha256":source_hash,"cutoutSha256":digest(tmp),"method":"rembg/u2netp","note":"Background removed; original portrait retained."}, indent=2)+"\n", encoding="utf-8")
                os.replace(tmp, dst)
                os.replace(tm, manifest)
            finally:
                tmp.unlink(missing_ok=True)
                tm.unlink(missing_ok=True)
            print(f"{folder}: {dst.name} hazır (görseli kontrol et)", flush=True)
            done += 1
        except Exception as e:
            print(f"{folder}: {e}", file=sys.stderr, flush=True)
            errors += 1
    print(f"Hazır {done}, atlanan {skipped}, hata {errors}. Orijinaller korunuyor.")
    return 1 if errors else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:
        print(f"Hata: {e}", file=sys.stderr)
        sys.exit(1)
