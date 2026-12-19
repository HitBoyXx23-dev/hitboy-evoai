import bpy
from mathutils import Vector
import json
from pathlib import Path
import sys

f,out=map(Path,sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(f))
objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert objects and all(len(o.data.vertices)>=32 and len(o.data.polygons)>=32 for o in objects)
# Render the imported color attribute explicitly. Some Blender importer
# builds otherwise use a grey material when the GLB omits material JSON.
for obj in objects:
    attributes=obj.data.color_attributes
    if not len(attributes):
        continue
    material=bpy.data.materials.new("Imported GLB vertex colors")
    material.use_nodes=True
    tree=material.node_tree
    node=tree.nodes.new('ShaderNodeVertexColor');node.layer_name=attributes[0].name
    tree.links.new(node.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    obj.data.materials.clear();obj.data.materials.append(material)
world=[o.matrix_world @ v.co for o in objects for v in o.data.vertices]
lo=Vector([min(v[i] for v in world) for i in range(3)])
hi=Vector([max(v[i] for v in world) for i in range(3)])
center=(lo+hi)/2
span=max(hi-lo)
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=16;scene.cycles.use_denoising=False
scene.render.resolution_x=350;scene.render.resolution_y=350;scene.render.resolution_percentage=100
scene.render.threads_mode='FIXED';scene.render.threads=3
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=True
scene.world=bpy.data.worlds.new('validation world')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[1].default_value=0.45
for xyz,strength in [((3,2,4),750),((-3,-2,2),450)]:
 light=bpy.data.lights.new('validation key','AREA');light.energy=strength;light.shape='DISK';light.size=3
 ob=bpy.data.objects.new('validation key',light);scene.collection.objects.link(ob);ob.location=center+Vector(xyz)*span
 ob.rotation_euler=(center-ob.location).to_track_quat('-Z','Y').to_euler()
camera=bpy.data.cameras.new('geometry inspection');ob=bpy.data.objects.new('geometry inspection',camera)
scene.collection.objects.link(ob);scene.camera=ob;camera.type='ORTHO';camera.ortho_scale=span*1.5
for name,vec in [('front',(3,3,2)),('back',(-3,2,1)),('side',(2,-3,0.8))]:
 ob.location=center+Vector(vec)*span;ob.rotation_euler=(center-ob.location).to_track_quat('-Z','Y').to_euler()
 scene.render.filepath=str(out)+f'-{name}.png';bpy.ops.render.render(write_still=True)
print('MESH_EVIDENCE '+json.dumps({'vertices':sum(len(o.data.vertices) for o in objects),
  'faces':sum(len(o.data.polygons) for o in objects),'extents':list(hi-lo)}))
