B=./blender-4.5.9-windows-x64/blender.exe
P(){ n=$1; shift; $B -b -noaudio -P plates.py -- name=$n "$@" 2>&1 | grep -E "Error|line [0-9]|DONE"; $B -b -noaudio -P pack.py -- name=$n ring=${R:-2048} 2>&1 | grep -E "Error|line [0-9]|SC"; echo "$n $(date +%T)"; }
FILM="cam=-3.3,-6.2,2.0 to=-1.3,0,3.1 at=-2.2,0,2.4 lens=28 shift=.10 sy=0 haze=.004"; HALL="cam=0,-17,1.6 to=0,0,3.3 lens=28 shift=0 sy=.06"
P home spp=96 parts=main,ring,mask,shut
R=4096 P film spp=96 $FILM
P hall spp=80 parts=main,ring,mask,shut $HALL
P settings spp=72 cam=-7.4,-10.5,1.2 to=-1.1,0,3.3 lens=31 shift=.20 sy=0
P movie spp=64 cam=5.6,-12,.7 to=-.8,0,3.9 lens=24 shift=.2 sy=0
P series spp=64 cam=-10.5,-11.5,3.6 to=-1.0,0,2.9 lens=26 shift=.2 sy=0
P library spp=64 cam=1.5,-22,4.6 to=1.5,2,3.6 lens=30 shift=.18 sy=-.05
P live spp=64 cam=-3,-20,2.4 to=3,2,4.0 lens=28 shift=.08 sy=0
P favorites spp=64 cam=8,-9,5.4 to=-.8,0,3.0 lens=24 shift=.2 sy=0
P recent spp=64 cam=-7,-7,1.1 to=-.9,0,3.3 lens=21 shift=.24 sy=0
P downloads spp=64 cam=10,-14.5,1.1 to=-.5,0,3.0 lens=30 shift=.22 sy=0
P home parts=burst
P hall parts=burst $HALL
echo ALL
