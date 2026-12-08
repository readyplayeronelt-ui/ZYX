"""Fit projected strands to bright ridges in photo 175. Time and depth belong to the animation."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("photo", type=Path)
args = parser.parse_args()
im = np.asarray(Image.open(args.photo).convert("RGB").resize((1080, 1350)), dtype=np.float32)
lum = im @ np.array([.21, .72, .07], "f4")
ridge = np.maximum(0, cv2.GaussianBlur(lum, (0, 0), .65) - cv2.GaussianBlur(lum, (0, 0), 3.3))
blue = np.maximum(0, im[:, :, 2] - .62*im[:, :, 0] - .38*im[:, :, 1])
rng = np.random.default_rng(175)
u = np.linspace(0, 1, 49)

def fit(center, family, count, lean=0):
    x0, y0 = center
    field = ridge + (.22*np.minimum(blue, 90) if family != "core" else .04*lum)
    out = []
    for index in range(count):
        n = 100
        sign = 1 if index % 2 else -1
        band = ((index*.61803399 + .16) % 1)
        amp = ({"willow":(135,375), "core":(22,149), "wheat":(48,145)})[family]
        h = np.maximum(8, amp[0]+(amp[1]-amp[0])*band+rng.uniform(-30,30,n))
        if family=="willow" and index%5<=1:
            h = rng.uniform(9,86,n)
        width, depth = {"willow":(510,510), "core":(212,235), "wheat":(156,56)}[family]
        spread = .095+.92*((index*.41421356+.14) % 1)
        dx = width*(sign*spread*rng.uniform(.65,1.32,n) + lean)
        down = depth*rng.uniform(.37,1.15,n)
        if family=="wheat":
            down = rng.uniform(-12,16,n)
        lift = 2*(h+np.sqrt(np.maximum(0,h*(h+down))))
        brake = rng.uniform(.72,1.95,(n,1))
        drift = rng.uniform(-.07,.07,(n,1))*width
        x = x0+dx[:,None]*(-np.expm1(-brake*u))/(-np.expm1(-brake))+drift*u*(1-u)*3
        y = y0-lift[:,None]*u+(down+lift)[:,None]*u*u
        if family=="core":
            theta = 2*np.pi*(index+.5)/count + rng.uniform(-.12,.12,(n,1))
            radius = rng.uniform(87,190,(n,1))
            travel = radius*(-np.expm1(-brake*u))/(-np.expm1(-brake))
            x = x0+np.cos(theta)*travel+drift*u*u*.26
            y = y0+np.sin(theta)*travel+rng.uniform(23,93,(n,1))*u*u
        def pix(x,y):return np.clip(np.rint(x).astype(int),0,1079),np.clip(np.rint(y).astype(int),0,1349)
        ix,iy=pix(x,y)
        valid=(x>1)&(x<1078)&(y>1)&(y<(1180 if family=="wheat" else 960))&(u>.10)
        evidence=np.minimum(field[iy,ix],145)
        score=(evidence*valid).sum(1)/np.maximum(1,valid.sum(1))*np.minimum(1,valid.sum(1)/30)
        best=score.argmax();x=x[best];y=y[best]
        tx=np.gradient(x);ty=np.gradient(y);norm=np.maximum(1,np.hypot(tx,ty));nx=-ty/norm;ny=tx/norm
        shifts=np.arange(-3,4)[:,None]
        ix,iy=pix(x+shifts*nx,y+shifts*ny)
        offset=shifts[:,0][(field[iy,ix]-2*np.abs(shifts)).argmax(0)]
        offset=np.convolve(offset,[.20,.60,.20],"same")*np.sin(np.pi*u)
        x=x+offset*nx;y=y+offset*ny;ix,iy=pix(x,y)
        bright=np.clip(np.convolve(field[iy,ix],[.20,.60,.20],"same")/104,0,1)
        warm=np.clip((im[iy,ix,0]-.80*im[iy,ix,2])/105,0,1)
        out.append([[round(float(px-x0),1),round(float(py-y0),1),int(255*b),int(255*t)]
                    for px,py,b,t in zip(x[::2],y[::2],bright[::2],warm[::2])])
    return out

result={"photo":"175","referenceSize":[1080,1350],"crowns":[],"floor":[]}
for center in ([319,367],[842,326]):
    result["crowns"].append({"center":center,"willow":fit(center,"willow",148),"core":fit(center,"core",84)})
for i,center in enumerate(([97,1168],[255,1158],[386,1164],[529,1147],[692,1152],[860,1167],[1003,1177])):
    result["floor"].append({"center":center,"wheat":fit(center,"wheat",23,(i%3-1)*.24)})
(ROOT/"src/twin-photo-strands.json").write_text(json.dumps(result,separators=(",",":")),encoding="utf8")
print("296 outer willow strands, 168 core strands and 161 bending wheat strands")
