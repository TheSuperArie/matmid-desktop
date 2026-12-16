from PIL import Image, ImageDraw, ImageFont
import os
S=1024
def base(size):
    im=Image.new("RGBA",(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.rounded_rectangle((40,40,S-40,S-40),radius=220,fill=(27,38,66,255))
    # open book
    gold=(214,163,74,255); cream=(246,239,224,255)
    d.polygon([(200,330),(500,390),(500,800),(200,740)],fill=cream)
    d.polygon([(824,330),(524,390),(524,800),(824,740)],fill=cream)
    d.rectangle((500,385,524,805),fill=gold)
    for i in range(5):
        y=450+i*60
        d.line([(250,y-30+i*0),(460,y+10)],fill=(180,170,150,255),width=14)
        d.line([(774,y-30),(564,y+10)],fill=(180,170,150,255),width=14)
    d.ellipse((440,170,584,314),fill=gold)
    return im.resize((size,size),Image.LANCZOS)
b=base(1024); b.save("build/icon.png")
b.resize((256,256),Image.LANCZOS).save("build/icon.ico",sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
b.resize((64,64),Image.LANCZOS).save("assets/tray.png") if os.path.isdir("assets") else None
