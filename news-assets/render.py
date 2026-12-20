from PIL import Image, ImageDraw
from math import sin,cos,pi
from pathlib import Path
out=Path(__file__).parent
ink='#005844'
mint='#98f1c7'
def render(w,h,x,y,scale,name):
    im=Image.new('RGB',(w*2,h*2),'#00634e')
    d=ImageDraw.Draw(im)
    for i in range(-h,w,46):
        d.line((2*i,2*h,2*(i+h),0),'#086b55',14)
    def flower(cx,cy,r,color):
        points=[]
        for i in range(720):
            a=i*pi/360
            l=r*(1+.075*cos(12*a))
            points.append((2*(cx+l*cos(a)),2*(cy+l*sin(a))))
        d.polygon(points,color)
    flower(x,y,340*scale,'#30ae88')
    flower(x,y,283*scale,mint)
    for a,b,r in [(-315,-151,48),(307,104,61),(-282,200,26),(246,-214,28)]:
        cx,cy=x+a*scale,y+b*scale
        d.polygon([(2*(cx+cos(i*pi/4)*r*scale*(.32 if i%2 else 1)),2*(cy+sin(i*pi/4)*r*scale*(.32 if i%2 else 1))) for i in range(8)],'#f7ffbc')
    for angle,color,offset in [(12,ink,-20),(5,'#ffbda7',-9),(-7,'#fffaf0',10)]:
        tile=Image.new('RGBA',(1100,900))
        t=ImageDraw.Draw(tile)
        def rect(box,r,c):
            t.rounded_rectangle(tuple(2*v for v in box),2*r,c)
        rect((52,48,498,402),43,ink)
        rect((58,54,492,396),38,color)
        if angle==-7:
            rect((89,89,461,239),24,ink)
            t.ellipse((712,208,814,310),'#ffdf84')
            t.polygon([(190,439),(383,240),(602,454),(221,454)],'#51ca9e')
            t.polygon([(380,454),(613,298),(901,454)],mint)
            rect((91,266,377,289),11,ink)
            rect((91,307,453,320),6,'#82afa0')
            rect((91,338,303,351),6,'#82afa0')
            for i in range(3):rect((371+i*32,337,387+i*32,353),8,ink)
        tile=tile.rotate(angle,resample=Image.Resampling.BICUBIC).resize((int(1100*scale),int(900*scale)),Image.Resampling.LANCZOS)
        im.paste(tile,(int(x*2-tile.width/2),int((y+offset*scale)*2-tile.height/2)),tile)
    im.resize((w,h),Image.Resampling.LANCZOS).save(out/name,optimize=True)
render(1200,900,600,450,1.08,'thumbnail.png')

def banner():
    im = Image.new('RGB', (3840,1200))
    d = ImageDraw.Draw(im)
    for x in range(3840):
        t = x/3840
        d.line((x,0,x,1200),(int(13+47*t),int(45+89*t),int(52+73*t)))
    def rect(x,y,w,h,r,c):
        d.rounded_rectangle((2*x,2*y,2*(x+w),2*(y+h)),2*r,c)
    def circle(x,y,r,c):
        d.ellipse((2*(x-r),2*(y-r),2*(x+r),2*(y+r)),c)
    def wave(y,a,phase,color):
        pts=[(x,2*(y+a*sin(x/340+phase))) for x in range(3841)]
        d.polygon(pts+[(3840,1200),(0,1200)],color)
    circle(1450,300,455,'#68cbaa')
    circle(1450,300,396,'#9bedd0')
    wave(412,106,2,'#268677')
    wave(445,85,1,'#156561')
    wave(545,100,3,'#0c4349')
    navy='#102e3a'
    paper='#fffaec'
    peach='#ff987d'
    yellow='#ffe191'
    for x,y,r in [(893,177,30),(1728,84,38),(1830,276,24),(783,254,12),(1000,72,16)]:
        d.polygon([(2*(x+r*cos(i*pi/4)*(.28 if i%2 else 1)),2*(y+r*sin(i*pi/4)*(.28 if i%2 else 1))) for i in range(8)],yellow)
    # Laptop and its wide carousel
    rect(981,94,632,384,32,navy)
    rect(1000,114,594,339,17,paper)
    rect(933,465,728,36,18,navy)
    rect(933,461,728,24,12,'#b1cbc7')
    rect(1234,461,126,11,5,'#517774')
    for i,c in enumerate([peach,yellow,'#48bd92']):
        circle(1032+22*i,141,7,c)
    rect(1023,166,548,213,24,'#c7efde')
    rect(1050,201,102,12,6,'#399478')
    rect(1050,230,224,24,12,navy)
    for i,w in enumerate([251,188]):
        rect(1050,275+i*20,w,8,4,'#649d92')
    rect(1050,321,103,34,17,ink)
    rect(1164,321,89,34,17,'#94d9bf')
    circle(1424,272,83,peach)
    circle(1424,272,55,yellow)
    for i,w in enumerate([113,73,93]):
        rect(1320+i*26,283+i*19,w,10,5,paper)
    rect(1246,406,42,12,6,ink)
    for i in range(3): circle(1305+i*22,412,6,'#80b3a5')
    # Phone with a full-width article
    rect(1488,163,205,370,34,navy)
    rect(1499,174,183,348,25,paper)
    rect(1559,181,64,12,6,navy)
    rect(1510,207,161,130,17,'#ffb397')
    circle(1590,266,40,yellow)
    for i,w in enumerate([95,66,79]):
        rect(1527+i*19,275+i*15,w,7,3,paper)
    rect(1519,357,131,17,8,navy)
    for i,w in enumerate([137,143,109,128,78]):
        rect(1519,391+i*17,w,7,3,'#78a89f')
    rect(1556,502,69,6,3,navy)
    im.resize((1920,600),Image.Resampling.LANCZOS).save(out/'banner.png',optimize=True)

banner()
