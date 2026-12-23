from burger import *
import json
style=sys.argv[1]; Q=float(sys.argv[2]) if len(sys.argv)>2 else 1; OUT=f'{HERE}/plates'; os.makedirs(OUT,exist_ok=True)
def go(spp=64,w=1920,h=1080,**k):
    s=reset(w,h,max(12,int(spp*(Q if Q<1 else 1))),int(100*(Q if Q<1 else 1)),**k)
    if len(sys.argv)>3: s.render.threads_mode='FIXED'; s.render.threads=int(sys.argv[3])
    return s
C0=-math.radians(36); SL=math.radians(36)
def split(M,pull=1.0,amp=1,seeds=95,c=C0,lift=0):
    L=layers(M,seeds,amp); e1=empty(); a=cut(L,M,c+SL/2,c-SL/2+math.tau,e1); e2=empty((math.cos(c)*pull,math.sin(c)*pull,lift)); b=cut(L,M,c-SL/2,c+SL/2,e2); hide(L); return e1,e2,a,b
def fast(s):
    c=s.cycles; c.max_bounces=3; c.diffuse_bounces=2; c.glossy_bounces=2; c.transmission_bounces=1; c.samples=10; c.adaptive_threshold=.08; c.denoising_quality='BALANCED'; c.denoising_prefilter='FAST'
    s.render.image_settings.compression=5
    for m in D.materials:
        if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes and m.name.split('.')[0] not in ('skin','nose'):
            for l in list(m.node_tree.links):
                if l.to_socket.name=='Subsurface Weight': m.node_tree.links.remove(l)
            m.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value=0
def out(n): render(f'{OUT}/{n}.png')
def peg(x,y,face,body,hat=None,hatc='#ffffff',s=1,skin='#e0ac7e'):
    # a turned wooden figure
    e=empty((x,y,0)); before=set(D.objects)
    lathe('b',smoothp([(0,0),(.15,0),(.165,.03),(.155,.2),(.11,.36),(.07,.42),(0,.42)]),mat('pb',body,rough=.45,coat=.3),n=48)
    ball((0,0,.53),.135,mat('ps',skin,rough=.45,coat=.2,noise_scale=4,noise_amt=.05))
    d=mat('eye','#22160f',rough=.2)
    for k in (-1,1): ball((k*.045,-.128,.545),.0135,d)
    h=mat('hat',hatc,rough=.6)
    if hat=='chef': cyl((0,0,.66),.1,.1,h); [ball((math.cos(a)*.06,math.sin(a)*.06,.76),.08,h) for a in (0,1.57,3.14,4.71)]; ball((0,0,.79),.08,h)
    if hat=='top': cyl((0,0,.645),.17,.02,h,.005); cyl((0,0,.73),.1,.17,h,.01); cyl((0,0,.67),.103,.03,mat('band','#cc3333',rough=.5),0)
    if hat=='straw': cyl((0,0,.625),.22,.018,h,.005); ball((0,0,.63),.115,h,(1,1,.75))
    if hat=='hard': ball((0,0,.57),.142,h,(1,1,.85)); cyl((0,-.03,.59),.165,.015,h,.005)
    if hat=='cap': ball((0,0,.56),.14,h,(1,1,.8)); cyl((0,-.1,.59),.1,.015,h,.005)
    for o in set(D.objects)-before-{e}:
        if o.parent is None: o.parent=e
    e.scale=(s,)*3; e.rotation_euler[2]=face; return e
def coin(loc,r=.3,rot=(0,0,0),m=None,m2=None):
    m=m or mat('gold','#e0a32e',rough=.22,metal=1); o=cyl(loc,r,r*.16,m,r*.03,rot,72); R=Matrix.LocRotScale(Vector(loc),bpy.context.object.rotation_euler,None)
    for k in (1,-1):
        bpy.ops.mesh.primitive_torus_add(major_radius=r*.86,minor_radius=r*.03,major_segments=72); t=bpy.context.object; t.matrix_world=R@Matrix.Translation((0,0,k*r*.08)); add(t,m)
    t=text('$',(0,0,0),r*1.35,m2 or m,BOLD,(0,0,0),ext=r*.03,bev=r*.012); t.matrix_world=R@Matrix.Translation((0,0,r*.08)); return o
BOLD=f'{HERE}/fonts/bricolage.ttf'; HEAVY=f'{HERE}/fonts/dela.ttf'

if style=='cinema':
    go(18); world('studio_small_09',.22,bg=lin('#0a0d14')); M=real(); split(M,1.05)
    cube((0,0,-.05),(60,60,.1),mat('f','#11151d',rough=.28,bump=.12,bump_scale=3),0)
    cube((0,11,4),(60,.2,16),mat('wall','#1c2a3c',rough=.9),0); light((2.5,7,2.0),(2.5,11,3.2),420,2.5,(.35,.6,1))
    light((-3.0,-4.4,4.4),(.4,0,.8),560,1.6,(1,.86,.68)); light((3.4,3.4,2.6),(0,0,1.1),900,1.4,(.45,.68,1)); light((-3.2,3.6,2.4),(0,0,1.2),380,1.2,(1,.5,.22)); light((1.2,-5.5,1.6),(.2,-.9,.8),70,1.2,(1,.92,.8))
    camera((.9,-7.2,2.0),(1.05,0,.8),50,f=2.2,focus=(.4,-1.0,.9)); out(style)

if style=='toys':
    s=go(16,look='AgX - Medium High Contrast'); world('studio_small_09',.75,bg=lin('#8fd0c6')); M=real(); L=layers(M); at=-math.pi/2-math.radians(18); g=mat('g','#8fd0c6',rough=.8)
    cube((0,0,-.05),(80,80,.1),g,0); people=[('chef','#ffffff','#e8efe9'),('straw','#e8c15a','#4e7fc4'),('cap','#d9402f','#f0b429'),('top','#1c2230','#1c2230'),('hard','#ffc21a','#ee7a2b'),('cap','#7a4fb5','#c58f5c'),('hard','#2f6fd6','#8a94a6')]; skins=['#e5b48a','#8a5636','#c98d5f','#f0c8a4','#6e432a','#d9a273','#a96f47']
    pins=[]
    for i,(n,v) in enumerate(COSTS):
        w=math.tau*v/15; mid=at+w/2; p=.72 if i==0 else .32; e=empty((math.cos(mid)*p,math.sin(mid)*p,0)); cut(L,M,at,at+w,e); at+=w
        r=1.5+p; x,y=math.cos(mid)*r,math.sin(mid)*r; x,y=((1.12,-1.95) if i==0 else (x*(1.05 if y>0 else 1),y)); peg(x,y,math.atan2(y,x)*0-x*.16,people[i][2],people[i][0],people[i][1],1.25,skins[i]); pins.append((n,x,y))
    hide(L); light((-5,-4,8),(0,0,0),1500,1.6,(1,.93,.82)); cam=camera((0,-9.2,6.6),(0,-.25,.5),58,f=.5,focus=(0,-1.0,.9)); bpy.context.view_layer.update(); from bpy_extras.object_utils import world_to_camera_view as wc; json.dump([(n,*wc(s,cam,Vector((x,y,1.35)))[:2]) for n,x,y in pins],open(f'{OUT}/toys.json','w')); out(style)

if style=='clay':
    def cl(c,s=5): 
        m=mat('c',c,rough=.62,sss=.12,sheen=.15,bump=.85,bump_scale=s); m.node_tree.nodes['Noise Texture'].inputs['Detail'].default_value=2.5; return m
    go(16); world('studio_small_09',.55,bg=lin('#f4b8a4')); M=real()
    M.pop('onion'); M.update(crown=cl('#e39a3f'),heel=cl('#e9ab57'),crumb=cl('#fbe6bb'),patty=cl('#6b3f2c',4),meat=cl('#8c5440'),cheese=cl('#ffc31f'),lettuce=cl('#6fbf3f'),tomato=cl('#e8432f'),flesh=cl('#f27a66'),seed=cl('#fff3d2',9)); random.seed(9)
    split(M,1.0,amp=5,seeds=34); cube((0,0,-.2),(7.4,4.8,.4),cl('#3fa7a0',2),.16); cube((0,0,-.5),(60,60,.1),cl('#f4b8a4',.8),0)
    g=cl('#f2c230',6); random.seed(2)
    for i in range(5): cyl((2.75+random.uniform(-.05,.05),-.1+random.uniform(-.05,.05),.08+i*.15),.42,.14,g,.05,(random.uniform(-.05,.05),random.uniform(-.05,.05),0))
    coin((2.5,-1.35,.36),.36,(1.25,0,.25),g,cl('#c9821a')); 
    light((-4,-4,6),(0,0,.5),750,2.2,(1,.93,.83)); light((5,1,3),(0,0,1),160,3,(.8,.85,1)); camera((.9,-8.4,3.7),(.75,-.1,.72),50,f=2.6,focus=(.3,-1.0,.8)); out(style)

if style=='paper':
    go(16); world(None,.5,(1,.96,.9)); pm={}
    def P(c): 
        if c not in pm: pm[c]=mat('p',c,rough=.95,bump=.3,bump_scale=60)
        return pm[c]
    def sheet(pts,y,c,th=.02):
        n=len(pts); v=[(x,y,z) for x,z in pts]+[(x,y+th,z) for x,z in pts]; return mesh('s',v,[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],P(c),False)
    def disc(x,z,r,y,c,n=80,wob=0): return sheet([(x+math.cos(a)*r*(1+wob*math.sin(a*12)),z+math.sin(a)*r*(1+wob*math.sin(a*12))) for a in [math.tau*i/n for i in range(n)]],y,c)
    for i,c in enumerate(['#f6d9a8','#f3c489','#eda766','#e2864b']): disc(-.2,1.7,3.3-i*.62,2.6-i*.28,c)
    random.seed(5)
    for y,c,b,hh in ((1.35,'#b9574a',.4,1.5),(1.0,'#7d3b46',.2,1.05)):
        x=-6
        pts=[(-6,-3)]
        while x<6: w=random.uniform(.35,.7); z=b+random.uniform(0,hh)*(.45+abs(x)/6); pts+=[(x,z),(x+w,z)]; x+=w
        sheet(pts+[(6,-3)],y,c)
        for _ in range(60): 
            xx=random.uniform(-5.5,5.5); zz=random.uniform(0,.9); disc(xx,zz,.028,y-.03,'#f6d9a8',12)
    # every layer is as thick as what it costs: 15 dollars, 3 units high
    U=2.75/15; z=-.92; X=0
    rows=[('Ingredients',4.5,'#6aa84f'),('Labor',4.0,'#7a4632'),('Other costs',2.25,'#e98a3a'),('Rent',1.5,'#d8432f'),('Utilities',.75,'#f7efe0'),('Packaging',.5,'#3f7f8c'),('Left over',1.5,'#ffd24a')]; pos=[]
    def bun(z0,h,top,y,c,r=1.65,k=1):
        pts=[]
        if top: pts=[(math.cos(a)*r*k,z0+math.sin(a)*h*k) for a in [math.pi*i/60 for i in range(61)]]
        else: pts=[(-r,z0),(r,z0)]+[(r-.35+math.cos(a)*.35,z0-h+.35*0+math.sin(a)*h*0) for a in ()]+[(r-.05,z0-h*.6),(r-.3,z0-h),(-r+.3,z0-h),(-r+.05,z0-h*.6)]
        return sheet(pts,y,c)
    for q,c in enumerate(['#c97b2e','#dd9240']): bun(-.98,.42-.08*q,False,.3-q*.14,c,1.65-.08*q)
    for i,(n,v,c) in enumerate(rows):
        h=v*U; w=1.72+.1*math.sin(i*2.4); y=.1-.05*i%.2
        for q in range(2):
            pts=[]; N=90; A=.045 if n in('Ingredients','Other costs') else .012
            x0=-w+q*.09;x1=w-q*.09
            pts=[(x0+(x1-x0)*k/N,z+h+.004+A*math.sin(k*.9+q*2)) for k in range(N+1)]+[(x1-(x1-x0)*k/N,z-.004) for k in range(N+1)]
            col=tuple(a*(1 if q else .72) for a in lin(c)); m=mat('p',col,rough=.95,bump=.3,bump_scale=60); o=sheet(pts,.12-q*.15-.03*(i%2)-(.24 if n=='Left over' else 0),c); o.data.materials[0]=m
        pos.append((n,v,z+h/2,h)); z+=h
    for q,c in enumerate(['#c97b2e','#dd9240','#eeb062']): bun(z+.04,1.0,True,.3-q*.16,c,1.72,1-q*.13)
    random.seed(3)
    for _ in range(16): a=random.uniform(.5,2.64); r=random.uniform(.3,.72); x,zz=math.cos(a)*1.72*r,z+.06+math.sin(a)*1.0*r; t=random.random()*3; sheet([(x+math.cos(b)*.07*math.cos(t)-math.sin(b)*.04*math.sin(t),zz+math.cos(b)*.07*math.sin(t)+math.sin(b)*.04*math.cos(t)) for b in [math.tau*k/20 for k in range(20)]],-.09-_*.004,'#fff2d0')
    sheet([(-7,-3)]+[(7,-3),(7,-1.35)]+[(7-14*k/140,-1.35+.05*math.sin(k*.5)) for k in range(141)],-.35,'#3b2130'); json.dump(pos,open(f'{OUT}/paper.json','w'))
    light((-5,-6,7),(0,0,1),1250,.7,(1,.93,.82)); light((5,-7,3),(0,0,1),120,4,(.85,.9,1)); camera((1.1,-14,.72),(1.1,0,.72),36,ortho=7.6); out(style)

if style=='flatpass':   # greyscale burger for the engraving, plus its own cut-out
    s=go(20,look='None'); s.render.film_transparent=True; world('studio_small_09',.55); split(real(),1.0); light((-4,-4,6),(0,0,.8),900,1.2); light((4,2,3),(0,0,1),350,1.5)
    camera((.9,-7.4,2.3),(.62,0,.8),50); s.render.image_settings.color_mode='RGBA'; out('cut_burger')
if style=='register':
    s=go(20); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; world('studio_small_09',.8); o=gltf('CashRegister_01'); a,b=bounds(o); c=(a+b)/2; light((-1,-1.6,1.6),c,30,.4); camera(c+Vector((-.6,-1.9,.45)),c+Vector((0,-.05,0)),45); out('cut_register')

if style=='xray':
    s=go(20,look='AgX - High Contrast'); s.cycles.transparent_max_bounces=32; world(None,1,lin('#02060d'))
    def ghost(n,c,k=1.0,fill=.012):
        m=D.materials.new(n); m.use_nodes=True; t=m.node_tree; nd=t.nodes; nd.clear(); o=nd.new('ShaderNodeOutputMaterial'); mx=nd.new('ShaderNodeMixShader'); tr=nd.new('ShaderNodeBsdfTransparent'); e=nd.new('ShaderNodeEmission'); lw=nd.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.32; pw=nd.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=2.1; ad=nd.new('ShaderNodeMath'); ad.inputs[1].default_value=fill
        e.inputs[0].default_value=(*lin(c),1); e.inputs[1].default_value=k; t.links.new(lw.outputs['Facing'],pw.inputs[0]); t.links.new(pw.outputs[0],ad.inputs[0]); t.links.new(ad.outputs[0],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0]); return m
    cols=dict(crown='#39b8ff',heel='#39b8ff',crumb='#1c6fb0',patty='#5a8cff',meat='#3355cc',cheese='#4fe3e0',lettuce='#33e6a8',tomato='#7aa2ff',flesh='#4a68cc',seed='#a8e4ff')
    A={k:ghost(k,c,1.5) for k,c in cols.items()}; L=layers(A,60); e1=empty(); cut(L,A,C0+SL/2,C0-SL/2+math.tau,e1); hide(L)
    hot=dict(crown='#ff9a2e',heel='#ff9a2e',crumb='#ffd48a',patty='#ff5a1f',meat='#ff7a3a',cheese='#ffd21f',lettuce='#ffe066',tomato='#ff3b2f',flesh='#ff7a5a',seed='#fff0c0'); B={k:mat(k,c,rough=.4,emit=.22) for k,c in hot.items()}; random.seed(4)
    L=layers(B,60); e2=empty((math.cos(C0)*1.05,math.sin(C0)*1.05,0)); cut(L,B,C0-SL/2,C0+SL/2,e2); hide(L)
    ln=mat('ln','#2f8fd0',emit=1.2)
    for r in (1.35,1.9,2.6,3.5): bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.006,major_segments=200,location=(0,0,-.02)); add(bpy.context.object,ln)
    for i in range(72): a=math.tau*i/72; cube((math.cos(a)*1.97,math.sin(a)*1.97,-.02),(.09 if i%6 else .2,.006,.006),ln,0,(0,0,a))
    light((-3,-4,4),(.9,-.6,.8),420,1,(1,.85,.7)); camera((1.0,-7.6,2.7),(.95,0,.72),50); out(style)

if style=='pixel':
    s=go(24,640,360,look='None'); world(None,1.0,lin('#ffffff'),bg=lin('#2b2145')); s.view_settings.view_transform='Standard'
    m=lambda c:mat('m',c,rough=1); fl=[m('#5d3f6a'),m('#6b4a78')]
    for i in range(-6,7):
        for j in range(-5,7): cube((i*.8,j*.8,-.05),(.8,.8,.1),fl[(i+j)%2],0)
    cube((0,5,1.6),(11,.2,3.4),m('#c65a4e'),0); cube((0,4.88,.6),(11,.1,1.2),m('#f1e3c4'),0)
    for x in (-3.3,3.3): cube((x,4.86,2.2),(2,.1,1.2),m('#7fd0ea'),0); cube((x,4.84,2.2),(.08,.12,1.2),m('#fff3d8'),0); cube((x,4.8,2.9),(2.3,.5,.18),m('#fff3d8'),0)
    cube((0,1.7,.55),(7.6,1.3,1.1),m('#e6533c'),0); cube((0,1.7,1.16),(8,1.6,.14),m('#ffe9b8'),0)
    for i in range(19): cube((-3.6+i*.4,1.02,.8),(.2,.06,.2),m('#fff3d8'),0)
    M={k:m(c) for k,c in dict(crown='#f0a13c',heel='#e08e30',crumb='#ffe2a0',patty='#6b3420',meat='#8c4a30',cheese='#ffd52e',lettuce='#68c23c',tomato='#ea3b2e',flesh='#ff7a5c',seed='#fff6dc').items()}
    a=split(M,1.0,seeds=26); a[0].location=(-.6,1.6,1.23); a[0].scale=(.95,)*3; a[1].location=(1.75,1.25,1.23); a[1].scale=(.95,)*3
    P=[(-3,3,'chef','#ffffff','#f3f3f3','#e5b48a'),(-3.3,-.6,'straw','#f0c84a','#3f7fd0','#8a5636'),(-1.1,-1.1,'cap','#ea3b2e','#ffc62e','#c98d5f'),(1.1,-1.1,'top','#1c1830','#3a2f63','#f0c8a4'),(3.3,-.6,'hard','#ffc21a','#ee7a2b','#6e432a')]
    for x,y,h,hc,b,sk in P: peg(x,y,0 if y>2 else math.pi+(-x*.12),b,h,hc,2.2 if y>2 else 1.9,sk)
    if True:
        l=D.lights.new('sun','SUN'); l.energy=2.2; l.angle=.02; o=D.objects.new('sun',l); bpy.context.collection.objects.link(o); o.rotation_euler=(.7,-.35,0)
    camera((0,-9.32,6.98),(0,.98,.58),50,ortho=10.6); out(style)

if style=='comic':
    s=go(20,look='None'); s.view_settings.view_transform='Standard'; vl=bpy.context.view_layer; vl.use_pass_normal=True; vl.use_pass_diffuse_color=True; vl.use_pass_object_index=True; vl.use_pass_z=True; s.render.film_transparent=True
    world(None,.35,(1,1,1)); M=real()
    M.pop('onion')
    for k in M: M[k]=mat(k,dict(crown='#f0a030',heel='#f0b050',crumb='#ffe6ae',patty='#7a3b22',meat='#a05a3c',cheese='#ffc814',lettuce='#6cc234',tomato='#ea2f20',flesh='#ff7058',seed='#fff4d4')[k],rough=1)
    e1,e2,a,b=split(M,1.0,seeds=60); ix={}
    for o in a+b: k=o.get('layer','seed'); o.pass_index=(ix.setdefault(k,len(ix)+1))*2+(o in b)
    reg=gltf('CashRegister_01'); 
    l=D.lights.new('sun','SUN'); l.energy=3.2; l.angle=.01; o=D.objects.new('sun',l); bpy.context.collection.objects.link(o); o.rotation_euler=(.75,-.55,0)
    s.use_nodes=True; t=s.node_tree; rl=next(n for n in t.nodes if n.type=='R_LAYERS'); fo=t.nodes.new('CompositorNodeOutputFile'); fo.format.file_format='OPEN_EXR'; fo.format.color_depth='16'; fo.format.color_mode='RGBA'; fo.base_path=OUT; fo.file_slots.clear()
    for n,sock in (('img','Image'),('nor','Normal'),('col','DiffCol'),('idx','IndexOB')): fo.file_slots.new(n); t.links.new(rl.outputs[sock],fo.inputs[n])
    def shot(n,cam,tgt,lens,hideb,hidea,hreg=True):
        for o in b: o.hide_render=hideb
        for o in a: o.hide_render=hidea
        for o in reg: o.hide_render=hreg
        for i,k in enumerate(('img','nor','col','idx')): fo.file_slots[i].path=f'comic_{n}_{k}_'
        camera(cam,tgt,lens); out('comic_'+n)
    keep={o:o.pass_index for o in b}
    for o in b: o.pass_index-=1
    e2.location=(0,0,0); shot('a',(1.0,-7,2.3),(0,0,.85),66,False,False); e2.location=(math.cos(C0)*1.1,math.sin(C0)*1.1,0)
    for o,i in keep.items(): o.pass_index=i
    shot('b',(.7,-7.2,3.0),(.55,-.1,.78),54,False,False); shot('c',(-.6,-6.2,1.7),(math.cos(C0)*1.6-.35,math.sin(C0)*1.6,.85),56,False,True)

if style in('chef','act'):
    s=go(18) if style=='chef' else go(14,720,1280); world('comfy_cafe',.55,rot=2.2); sk=mat('skin','#d99a72',rough=.42,sss=.35,sssr=(1,.35,.2),coat=.12,noise_scale=5,noise_amt=.05,bump=.12,bump_scale=50); sk2=mat('nose','#d6876a',rough=.4,sss=.4,sssr=(1,.3,.2),coat=.15)
    wh=mat('white','#f4f1ea',rough=.8,sheen=.3,bump=.25,bump_scale=30); hair=mat('hair','#2c1a12',rough=.45); H=Vector((.0,1.5,2.5)); eyes=[]; lids=[]; brows=[]; mark0=set(D.objects)
    def B(p,r,m,sc=(1,1,1),rot=(0,0,0)): return ball(H+Vector(p),r,m,sc,rot)
    def blob(parts,m,res=.045):
        mb=D.metaballs.new('mb'); mb.resolution=res; mb.render_resolution=res; mb.threshold=.35; o=D.objects.new('mb',mb); bpy.context.collection.objects.link(o)
        for p,r,sc in parts: e=mb.elements.new(type='ELLIPSOID'); e.co=p; e.radius=r*1.55; e.size_x,e.size_y,e.size_z=sc
        bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); me=D.meshes.new_from_object(o.evaluated_get(dg)); D.objects.remove(o); q=D.objects.new('blob',me); bpy.context.collection.objects.link(q); add(q,m); sm=q.modifiers.new('s','SMOOTH'); sm.factor=.8; sm.iterations=12; return q
    h=blob([((0,0,.08),.8,(.95,.92,1)),((0,-.14,-.36),.62,(1.05,.95,.75)),((-.36,-.36,-.2),.33,(1,.9,.9)),((.36,-.36,-.2),.33,(1,.9,.9)),((0,-.38,-.58),.3,(1.1,.8,.7)),((-.3,-.5,.3),.26,(1.3,.6,.5)),((.3,-.5,.3),.26,(1.3,.6,.5))],sk); h.location=H
    n=blob([((0,-.12,-.04),.24,(.95,1,.9)),((-.15,0,-.06),.14,(1,1,.9)),((.15,0,-.06),.14,(1,1,.9)),((0,.06,.2),.13,(.8,1,1.6))],sk2,.03); n.location=H+Vector((0,-.83,-.08))
    for k in (-1,1):
        B((k*.86,.02,-.08),.2,sk,(.45,.8,1.15),(0,k*.2,k*-.3)); B((k*.88,-.03,-.08),.12,sk2,(.4,.7,1.1),(0,0,k*-.3))
        ec=Vector((k*.3,-.66,.12)); B(ec,.2,mat('sclera','#fbf7f0',rough=.08,sss=.1,coat=1))
        look=(Vector((1.1,-2.2,.5))-(H+ec)).normalized(); i1=ball(H+ec+look*.135,.09,mat('iris','#5a3516',rough=.1,coat=1)); i2=ball(H+ec+look*.175,.058,mat('pupil','#050302',rough=.05,coat=1)); eyes.append((H+ec,i1,i2))
        up=B(ec+Vector((0,.012,.035)),.217,sk,(1,1,1),(-.18,0,0)); w=cube(H+ec+Vector((0,0,-.245)),(1,1,.56),sk,0,(.42,k*-.2,0)); b=up.modifiers.new('b','BOOLEAN'); b.object=w; b.operation='DIFFERENCE'; w.hide_render=True; lids.append((up,w,H+ec,w.rotation_euler.copy()))
        lo=B(ec+Vector((0,.012,-.02)),.213,sk); w=cube(H+ec+Vector((0,0,.2)),(1,1,.62),sk,0,(.1,0,0)); b=lo.modifiers.new('b','BOOLEAN'); b.object=w; b.operation='DIFFERENCE'; w.hide_render=True
        for i in range(9): t=i/8; bo=B((k*(.1+.42*t),-.83+.18*t*t,.43+.10*(1-t)-.07*t*t),.062*(1-.45*t),hair,(1.5,.8,.95),(0,k*(.35-.2*t),0)); brows.append((bo,k,bo.location.copy()))
        for i in range(12): t=i/11; B((k*(.03+.52*t),-.9+.2*t*t,-.34-.13*t+.16*t**3),.125*(1-.72*t**1.5),hair,(1.35,.8,.85),(0,k*.25,0))
        for i in range(10): t=i/9; B((k*(.8-.04*t),.0+.28*t,.16-.45*t),.13,hair,(.7,1.2,1.2))
    B((0,-.66,-.56),.17,mat('lip','#b0554a',rough=.35,sss=.3,coat=.3),(1.15,.55,.32))
    hat=lathe('hat',smoothp([(0,.38),(.79,.38),(.81,.44),(.79,.9),(.86,1.0),(1.08,1.2),(1.1,1.45),(.86,1.66),(.4,1.72),(0,1.7)]),wh,n=240); 
    for v in hat.data.vertices:
        if v.co.z>.86: a=math.atan2(v.co.y,v.co.x); q=min(1,(v.co.z-.86)/.35); d=1+q*(.045*math.sin(a*13)+.03*math.sin(a*5+1)); v.co.x*=d; v.co.y*=d
    hat.location=H+Vector((0,.05,0)); hat.rotation_euler=(-.1,.07,0); headparts=[o for o in D.objects if o not in mark0 and o.name!='mb']
    blob([((0,1.75,.5),1.5,(1.15,.75,1)),((-1.05,1.7,.95),.65,(1,.9,.9)),((1.05,1.7,.95),.65,(1,.9,.9)),((-1.35,1.0,.4),.5,(.8,1.2,.9)),((1.35,1.0,.4),.5,(.8,1.2,.9)),((0,1.5,1.4),.6,(1.1,.9,.8))],wh,.07)
    red=mat('red','#c8281c',rough=.6,sheen=.3)
    for i in range(26): a=math.tau*i/26; ball((math.cos(a)*.66,1.42+math.sin(a)*.56,1.63-.12*math.cos(a+1.57)*-1),.2,red,(1,1,.62))
    B((.06,-.72,-1.05),.18,red,(1,.7,.85)); [ball((k,.78,.9),.055,mat('btn','#20242c',rough=.3)) for k in (-.32,.32)]
    for k in (-1,1):   # gloved hands resting on the counter
        blob([((0,0,0),.34,(1,1.1,.6))]+[((.23*(j-1.5)*.75,-.36-.05*(1-abs(j-1.5)),-.03),.14,(.8,1.7,.8)) for j in range(4)]+[((-k*.34,-.08,0),.14,(1.4,.9,.8))],wh,.04).location=(k*1.75,-.2,.2)
    cube((0,-1.2,-.2),(14,3.2,.4),mat('counter','#5a2f1c',rough=.22,coat=.5,noise_scale=2.4,noise_amt=.22),.05)
    lathe('plate',smoothp([(0,.0),(.45,.0),(.8,.07),(.86,.1),(.8,.11),(.45,.045),(0,.04)]),mat('china','#f7f5f0',rough=.12,coat=1)).location=(.75,-1.75,0)
    M=real(); random.seed(4); L=layers(M); e=empty((.75-math.cos(C0)*.38,-1.75-math.sin(C0)*.38,.05)); e.scale=(.7,)*3; cut(L,M,C0-SL/2,C0+SL/2,e); hide(L)
    light((-4,-3,5.5),(0,1,2.3),620,1.6,(1,.87,.72)); light((4.5,2.8,4),(0,1.5,2.5),700,1.1,(.5,.7,1)); light((1.2,-4.5,1.2),(.3,-1.5,.5),60,.9,(1,.93,.85)); 
    if style=='chef': camera((.75,-9.6,2.7),(.8,0,1.55),42,f=1.0,focus=(.15,.5,2.3)); out(style)
    else:
        neck=empty(H+Vector((0,.1,-.75))); bpy.context.view_layer.update()
        for o in headparts:
            if o.parent is None: m=o.matrix_world.copy(); o.parent=neck; o.matrix_parent_inverse=neck.matrix_world.inverted(); o.matrix_world=m
        cam=camera((.4,-8,2.4),(.3,0,1.75),40,f=1.2,focus=(.1,.6,2.4)); N=84; F0,F1=[int(q) for q in sys.argv[5].split('-')]; os.makedirs(f'{HERE}/clip',exist_ok=True)
        fast(s)
        ez=lambda t:max(0,min(1,t))**2*(3-2*max(0,min(1,t)))
        base={o:o.location.copy() for o in D.objects}
        for f in range(F0,F1):
            t=f/24; up=ez((t-1.35)/.45); push=ez(t/3.5)
            plate=Vector((.75,-1.75,.55)); cl=Vector((.42,-8.6+push*1.7,2.45+push*.06)); tgt=Vector((.34,0,1.66+push*.22)); cam.location=cl; cam.rotation_euler=(tgt-cl).to_track_quat('-Z','Y').to_euler(); cam.data.dof.focus_distance=(H+Vector((0,-.7,0))-cl).length
            neck.rotation_euler=(.20*(1-up)-.03*up+.012*math.sin(t*2.1),.05*math.sin(t*1.3)*(1-up)+.09*up,.17*(1-up)+.05*up)
            bl=max(0,1-abs(t-1.3)/.13); bl=max(bl,max(0,1-abs(t-2.75)/.12))
            for e,i1,i2 in eyes:
                aim=(plate*(1-up)+cl*up-e).normalized(); aim=neck.rotation_euler.to_matrix().inverted()@aim if up>.01 or True else aim
                i1.location=base[i1]*0+e+aim*.135; i2.location=e+aim*.175
            for o,w,e,r0 in lids: w.location=base[w]+Vector((0,0,-.10*bl+.035*up-.0)) ; w.rotation_euler=(r0[0]-.28*up,r0[1]*(1-.4*up)-0,0); w.location.z-=.26*bl
            for o,k,l0 in brows: o.location=l0+Vector((0,0,.085*up*(1 if k>0 else .25)))
            render(f'{HERE}/clip/b{f:03d}.png')

if style=='pull':
    s=go(14,720,1280); world('studio_small_09',.26,bg=lin('#0a0d14')); M=real(); e1,e2,a,b=split(M,0)
    for k in ('crown','heel','crumb','cheese','lettuce','tomato','flesh','seed'): pass
    cube((0,0,-.05),(60,60,.1),mat('f','#11151d',rough=.28),0); cube((0,11,4),(60,.2,16),mat('wall','#1c2a3c',rough=.9),0); light((1.5,7,2.0),(1.5,11,3.4),420,2.5,(.35,.6,1))
    light((-3.0,-4.4,4.4),(.4,0,.8),560,1.6,(1,.86,.68)); light((3.4,3.4,2.6),(0,0,1.1),900,1.4,(.45,.68,1)); light((-3.2,3.6,2.4),(0,0,1.2),380,1.2,(1,.5,.22)); light((1.2,-5.5,1.6),(.2,-.9,.8),70,1.2,(1,.92,.8))
    cam=camera((0,-8,2),(0,0,.8),42,f=2.4,focus=(0,-1,.9)); F0,F1=[int(q) for q in sys.argv[5].split('-')]; os.makedirs(f'{HERE}/clip',exist_ok=True)
    fast(s)
    def back(t): t=max(0,min(1,t)); c=1.9; return 1+(c+1)*(t-1)**3+c*(t-1)**2
    ez=lambda t:max(0,min(1,t))**2*(3-2*max(0,min(1,t)))
    for f in range(F0,F1):
        t=f/24; p=1.12*back((t-.75)/.55) if t>.75 else 0; lift=.34*ez((t-1.5)/.7); an=-.42+ .62*ez(t/3)
        e2.location=(math.cos(C0)*p,math.sin(C0)*p,lift); e2.rotation_euler=(0,0,-.28*ez((t-1.5)/.9)); x=.42*ez((t-.7)/.9); R=8.6-1.3*ez(t/3)
        q=1+.03*math.sin(min(1,max(0,(t-.6)/.15))*math.pi); e1.scale=(1/q**.5,1/q**.5,q)
        cl=Vector((x+math.sin(an)*R,-math.cos(an)*R,2.5-.45*ez(t/3))); tg=Vector((x,0,.82)); cam.location=cl; cam.rotation_euler=(tg-cl).to_track_quat('-Z','Y').to_euler(); cam.data.dof.focus_distance=R-1.0
        render(f'{HERE}/clip/a{f:03d}.png')

if style=='toyact':
    s=go(12,720,1280); world('studio_small_09',.75,bg=lin('#8fd0c6')); M=real(); L=layers(M); at=-math.pi/2-SL/2; cube((0,0,-.05),(80,80,.1),mat('g','#8fd0c6',rough=.8),0)
    who={'Left over':('chef','#ffffff','#e8efe9','#e5b48a'),'Ingredients':('straw','#e8c15a','#4e7fc4','#8a5636'),'Other costs':('hard','#2f6fd6','#8a94a6','#a96f47'),'Packaging':('cap','#7a4fb5','#c58f5c','#d9a273'),'Utilities':('hard','#ffc21a','#ee7a2b','#6e432a'),'Rent':('top','#1c2230','#1c2230','#f0c8a4'),'Labor':('cap','#d9402f','#f0b429','#c98d5f')}
    order=[('Left over',1.5),('Ingredients',4.5),('Other costs',2.25),('Packaging',.5),('Utilities',.75),('Rent',1.5),('Labor',4.0)]; act=[]
    for n,v in order:
        w=math.tau*v/15; mid=at+w/2; e=empty(); cut(L,M,at,at+w,e); at+=w; h=who[n]; act.append((n,mid,e,peg(0,0,0,h[2],h[0],h[1],1.25,h[3])))
    hide(L); light((-5,-4,8),(0,0,0),1500,1.6,(1,.93,.82)); fast(s); cam=camera((0,-7.4,8.3),(0,-.1,.4),44); os.makedirs(f'{HERE}/clip',exist_ok=True)
    from bpy_extras.object_utils import world_to_camera_view as wc
    ez=lambda t:max(0,min(1,t))**2*(3-2*max(0,min(1,t))); back=lambda t:1+2.4*(max(0,min(1,t))-1)**3+1.4*(max(0,min(1,t))-1)**2
    turn={'Ingredients':0,'Labor':1,'Other costs':2,'Rent':3,'Utilities':4,'Packaging':5,'Left over':6}; F0,F1=[int(q) for q in sys.argv[5].split('-')]
    spread={'Other costs':.16,'Packaging':.05,'Utilities':-.09,'Rent':-.12}
    for f in range(F0,F1):
        t=f/12; pts=[]; push=ez((t-2.75)/.8)
        for n,mid,e,p in act:
            k=turn[n]; walk=ez((t-.05*k)/.75); t0=1.0+.24*k+(.12 if k==6 else 0); pull=back((t-t0)/.42) if t>t0 else 0; far=1.0 if k==6 else .42; d=far*pull
            e.location=(math.cos(mid)*d,math.sin(mid)*d,.0); q=1+.05*math.sin(max(0,min(1,(t-t0+.1)/.3))*math.pi); e.scale=(1,1,q)
            a=mid+spread.get(n,0); r=4.6-3.02*walk+d*(1.15 if k!=6 else .55); r+=.62*max(0,math.sin(a))*walk; x,y=math.cos(a)*r,math.sin(a)*r
            if k==6: x,y=.98*walk+.1,-4.6+2.75*walk
            hop=abs(math.sin(walk*math.pi*4))*.32*(1-walk*.55) if walk<1 else (abs(math.sin((t-t0)/.42*math.pi))*.22 if 0<t-t0<.42 else 0)
            if k==6 and t>t0+.42: hop=abs(math.sin((t-t0-.42)*math.pi*2.1))*.16*max(0,1-(t-t0-.42)/1.1)
            p.location=(x,y,hop); p.rotation_euler=(0,.07*math.sin(walk*math.pi*4),-x*.14); pts.append((n,x,y,hop,max(0,min(1,(t-t0)/.2))))
        cam.location=(.12*push,-7.4+1.0*push,8.3-1.1*push); cam.rotation_euler=(Vector((.12*push,-.1-.35*push,.4))-cam.location).to_track_quat('-Z','Y').to_euler(); bpy.context.view_layer.update()
        json.dump([(n,*wc(s,cam,Vector((x,y,hop+1.12)))[:2],o) for n,x,y,hop,o in pts],open(f'{HERE}/clip/t{f:03d}.json','w')); render(f'{HERE}/clip/t{f:03d}.png')
