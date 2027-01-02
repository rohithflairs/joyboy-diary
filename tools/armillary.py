"""Run blender -b --factory-startup -P tools/armillary.py from the project root."""
import bpy, math, os
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
def ball(r,x=0,y=0,z=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8 if r<.02 else 24,ring_count=5 if r<.02 else 12,radius=r,location=(x,y,z))
    bpy.ops.object.shade_smooth()
def ring(r,t,rx=0,ry=0,z=0):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=72,minor_segments=8,rotation=(rx,ry,0),location=(0,0,z))
    bpy.ops.object.shade_smooth()
def stem(r,h,z,rx=0,ry=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=r,depth=h,location=(0,0,z),rotation=(rx,ry,0))
for z,r,h in [(.035,.39,.07),(.09,.34,.04),(.13,.28,.055),(.22,.085,.17),(.3,.145,.04),(.34,.105,.045)]:
    stem(r,h,z)
    ring(r,.012,z=z+h/2)
ball(.116,z=.224)
z=.93
ring(.58,.024,1.57,0,z)
ring(.545,.013,1.57,.1,z)
ring(.51,.02,.28,.32,z)
ring(.51,.012,.36,.32,z)
ring(.50,.014,1.42,.96,z)
ring(.49,.012,1.1,-.68,z)
ring(.435,.014,-.69,.52,z)
ball(.145,z=z)
stem(.013,1.42,z,0,-.38)
for s in (-1,1):
    ball(.046,-s*.25,0,z+s*.625)
    ball(.046,s*.58,0,z)
for i in range(48):
    a=i*math.pi/24
    ball(.018 if i%4==0 else .009,.54*math.sin(a),0,z+.54*math.cos(a))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.context.object.name="Brass"
bpy.ops.export_scene.gltf(filepath=os.path.abspath("client/public/armillary.glb"),export_texcoords=False,export_materials='NONE')
