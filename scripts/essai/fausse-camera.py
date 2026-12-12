"""Fabrique une fausse caméra (camera.y4m) : une personne entre par la porte, puis ressort.
Photo de test publique de MediaPipe. Usage : python3 fausse-camera.py <dossier>"""
import subprocess, sys, urllib.request
from pathlib import Path
from PIL import Image

dossier = Path(sys.argv[1])
photo = dossier / "pose.jpg"
urllib.request.urlretrieve("https://storage.googleapis.com/mediapipe-assets/pose.jpg", photo)
personne = Image.open(photo).convert("RGB").crop((240, 220, 760, 650))
L, H = 640, 480
fond = Image.new("RGB", (L, H), (128, 128, 120))

def image(t):  # t = 0 : près de la porte (loin) ; t = 1 : près de l'écran
    im = fond.copy()
    hauteur = int(H * (0.22 + 0.45 * t))
    largeur = int(personne.width * hauteur / personne.height)
    pieds = int(H * (0.32 + 0.63 * t))  # les pieds passent la ligne par défaut (y = 0,6)
    im.paste(personne.resize((largeur, hauteur)), (L // 2 - largeur // 2, pieds - hauteur))
    return im

images = [image(i / 59) for i in range(60)] + [fond] * 15 + [image(1 - i / 59) for i in range(60)] + [fond] * 15
for k, im in enumerate(images):
    im.save(dossier / f"f_{k:03d}.png")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "15", "-i", str(dossier / "f_%03d.png"),
                "-pix_fmt", "yuv420p", str(dossier / "camera.y4m")], check=True)
for f in dossier.glob("f_*.png"):
    f.unlink()
print(dossier / "camera.y4m")
