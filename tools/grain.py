"""Generate the small seamless surface maps used by Joyboy, using NumPy and Pillow."""
import numpy as np
from PIL import Image
rng=np.random.default_rng(28)
N=1024
def grain(x,y):
    layer=Image.fromarray(rng.normal(0,1,(y,x)).astype('float32'))
    return np.asarray(layer.resize((N,N),Image.Resampling.BICUBIC))
y,x=np.indices((N,N))
v=y+grain(5,4)*17+grain(11,9)*3.4+grain(23,13)*1.2
ring=0
for a,b in [(120,260),(710,610),(790,99),(404,920)]:
    d=np.sqrt(((x-a)*.28)**2+(y-b)**2)
    v+=(y-b)*np.exp(-d/32)*1.6
    ring+=np.exp(-d/13)*60
r=np.int32(v)%N
t=grain(5,190)*10+grain(4,54)*14+grain(7,9)*13+grain(31,420)*8+grain(19,970)*6
t=t[r,x]+np.sin(v*.7)*5+np.sin(v*.24)*5+grain(N,N)*5-ring
Image.fromarray(np.clip(165+t,60,239).astype('uint8')).save('client/public/walnut.webp',quality=90)
t=grain(240,222)*13+grain(75,65)*10+grain(16,20)*9+grain(N,N)*13
Image.fromarray(np.clip(185+t,40,240).astype('uint8')).resize((512,512)).save('client/public/hide.webp',quality=90)
