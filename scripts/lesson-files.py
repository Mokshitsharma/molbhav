"""Puts downloaded dubs (notes/lesson/<lang>.raw.mp4 and .srt) into public/lesson, smaller and with web captions."""
import pathlib, re, subprocess, sys
for lang in sys.argv[1:]:
    src = pathlib.Path("notes/lesson")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(src / f"{lang}.raw.mp4"), "-c:v", "copy", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", f"public/lesson/{lang}.mp4"], check=True)
    srt = (src / f"{lang}.srt").read_text(encoding="utf-8-sig")
    pathlib.Path(f"public/lesson/{lang}.vtt").write_text("WEBVTT\n\n" + re.sub(r"(\d\d:\d\d:\d\d),(\d{3})", r"\1.\2", srt), encoding="utf-8", newline="\n")
