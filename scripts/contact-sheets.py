from pathlib import Path
import sys, subprocess, os
from io import BytesIO
from PIL import Image, ImageDraw
FF = os.environ.get('FFMPEG_EXE') or str(Path.home()/'AppData/Roaming/Python/Python312/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')
ROOT = Path(__file__).resolve().parents[1]
VIDEO = Path(sys.argv[1])
clips = [('01','8a1b19043b9ff13ec432061a758edc55.mp4',19.5),('02','283754a5028943dd217e1af55e71a504.mp4',39.85),('03','e0e1572cba120439fed8f9f84121f8e6.mp4',37.25)]
for ix,name,end in clips:
    times = [0,.5,2,4,6,8,10,12,13,14,15,16,17,18] + ([19,21,24,28,32,36] if end>20 else [19])
    portrait=ix!='01'
    cw,ch=(152,216) if portrait else (214,138)
    cols=7 if portrait else 5
    pic=Image.new('RGB',(cw*cols,ch*((len(times)+cols-1)//cols)),(32,36,43))
    draw=ImageDraw.Draw(pic)
    for k,t in enumerate(times):
        b=subprocess.check_output([FF,'-loglevel','error','-ss',str(t),'-i',str(VIDEO/name),'-frames:v','1','-vf','scale=214:196:force_original_aspect_ratio=decrease','-c:v','mjpeg','-f','image2pipe','pipe:1'])
        if not b:continue
        im=Image.open(BytesIO(b));x,y=(k%cols)*cw,(k//cols)*ch
        pic.paste(im,(x+(cw-im.width)//2,y));draw.text((x+4,y+ch-15),f'{ix}    {t:04.1f} s',fill=(235,229,205))
    pic.save(ROOT/'analysis'/('reference-'+ix+'.jpg'),quality=88)

