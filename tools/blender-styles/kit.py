import bpy, math, random, os, sys, time
from mathutils import Vector, Matrix, noise
HERE=os.path.dirname(os.path.abspath(__file__))
D=bpy.data
def reset(w=1920,h=1080,spp=48,pct=100,look='AgX - Medium High Contrast'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles
    c.device='CPU'; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.use_adaptive_sampling=True; c.adaptive_threshold=0.03
    c.max_bounces=6; c.diffuse_bounces=3; c.glossy_bounces=3; c.transmission_bounces=6; c.caustics_reflective=False; c.caustics_refractive=False
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=pct
    s.view_settings.view_transform='AgX'
    try: s.view_settings.look=look
    except Exception as e: print(e)
    s.render.use_persistent_data=True
    return s
def world(hdr=None,strength=1.0,color=None,rot=0,bg=None):
    w=D.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; n=w.node_tree.nodes; l=w.node_tree.links; b=n['Background']; b.inputs[1].default_value=strength
    if hdr:
        e=n.new('ShaderNodeTexEnvironment'); e.image=D.images.load(f'{HERE}/ph/{hdr}.hdr'); m=n.new('ShaderNodeMapping'); t=n.new('ShaderNodeTexCoord'); m.inputs['Rotation'].default_value[2]=rot
        l.new(t.outputs['Generated'],m.inputs[0]); l.new(m.outputs[0],e.inputs[0]); l.new(e.outputs[0],b.inputs[0])
    elif color: b.inputs[0].default_value=(*color,1)
    if bg:
        b2=n.new('ShaderNodeBackground'); b2.inputs[0].default_value=(*bg,1); mx=n.new('ShaderNodeMixShader'); lp=n.new('ShaderNodeLightPath')
        l.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); l.new(b.outputs[0],mx.inputs[1]); l.new(b2.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],n['World Output'].inputs[0])
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
def mat(name,col,rough=.5,metal=0,sss=0,sssr=(1,.3,.1),coat=0,trans=0,emit=0,noise_scale=0,noise_amt=.15,bump=0,bump_scale=20,sheen=0,ior=1.45):
    m=D.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']
    c=lin(col) if isinstance(col,str) else col
    p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal; p.inputs['IOR'].default_value=ior
    p.inputs['Subsurface Weight'].default_value=sss; p.inputs['Subsurface Radius'].default_value=sssr; p.inputs['Subsurface Scale'].default_value=.08
    p.inputs['Coat Weight'].default_value=coat; p.inputs['Transmission Weight'].default_value=trans; p.inputs['Sheen Weight'].default_value=sheen
    if emit: p.inputs['Emission Color'].default_value=(*c,1); p.inputs['Emission Strength'].default_value=emit
    if noise_scale or bump: tc=n.new('ShaderNodeTexCoord')
    if noise_scale:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=noise_scale; t.inputs['Detail'].default_value=8; l.new(tc.outputs['Object'],t.inputs[0])
        r=n.new('ShaderNodeValToRGB'); a,b=(1-noise_amt*2),(1+noise_amt*2)
        r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7
        r.color_ramp.elements[0].color=(*[x*a for x in c],1); r.color_ramp.elements[1].color=(*[min(1,x*b) for x in c],1)
        l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],p.inputs['Base Color'])
    if bump:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=bump_scale; t.inputs['Detail'].default_value=10; l.new(tc.outputs['Object'],t.inputs[0])
        bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.05; l.new(t.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],p.inputs['Normal'])
    return m
def add(o,m=None,smooth=True):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if smooth and o.type=='MESH':
        for f in o.data.polygons: f.use_smooth=True
    return o
def mesh(name,verts,faces,m=None,smooth=True):
    me=D.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); o=D.objects.new(name,me); bpy.context.collection.objects.link(o); return add(o,m,smooth)
def cube(loc,size,m,bev=.03,rot=(0,0,0),seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.scale=size; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg
    return add(o,m)
def cyl(loc,r,h,m,bev=.02,rot=(0,0,0),n=96,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=h,location=loc,rotation=rot); o=bpy.context.object
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; b.limit_method='ANGLE'
    return add(o,m)
def ball(loc,r,m,scale=(1,1,1),rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=r,location=loc,rotation=rot); o=bpy.context.object; o.scale=scale; return add(o,m)
def light(loc,to,power,size=2,color=(1,1,1),size_y=None,spread=None):
    l=D.lights.new('l','AREA'); l.energy=power; l.size=size; l.color=color
    if size_y: l.shape='RECTANGLE'; l.size_y=size_y
    if spread: l.spread=spread
    o=D.objects.new('l',l); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def camera(loc,to,lens=50,f=None,focus=None,ortho=None):
    c=D.cameras.new('c'); c.lens=lens; o=D.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.camera=o
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    if f: c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.focus_distance=(Vector(focus or to)-Vector(loc)).length
    return o
def text(s,loc,size,m,font,rot=(math.pi/2,0,0),align='CENTER',ext=.02,bev=.005,valign='CENTER',space=1):
    c=D.curves.new('t','FONT'); c.body=s; c.size=size; c.align_x=align; c.align_y=valign; c.extrude=ext; c.bevel_depth=bev; c.bevel_resolution=2; c.space_character=space
    c.font=D.fonts.load(font); o=D.objects.new('t',c); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; c.materials.append(m); return o
def gltf(name):
    before=set(D.objects); bpy.ops.import_scene.gltf(filepath=f'{HERE}/ph/{name}/{name}.gltf'); return [o for o in D.objects if o not in before]
def bounds(os_):
    bpy.context.view_layer.update(); p=[o.matrix_world@Vector(c) for o in os_ if o.type=='MESH' for c in o.bound_box]
    return Vector([min(v[i] for v in p) for i in range(3)]),Vector([max(v[i] for v in p) for i in range(3)])
def render(path):
    t=time.time(); bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True); print('RENDER',path,round(time.time()-t,1),'s',flush=True)
