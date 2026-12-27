from kit import *
random.seed(4)
def grad(name,lo,hi,z0,z1,rough=.38,sss=.12,coat=.25,noise_amt=1,bump=.12):
    m=mat(name,'#ffffff',rough=rough,sss=sss,coat=coat,bump=bump,bump_scale=9); n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']
    g=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Object'],sp.inputs[0])
    t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=2.2; t.inputs['Detail'].default_value=9; t.inputs['Roughness'].default_value=.62; l.new(g.outputs['Object'],t.inputs[0])
    mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=z0; mr.inputs[2].default_value=z1; l.new(sp.outputs[2],mr.inputs[0])
    ma=n.new('ShaderNodeMath'); ma.operation='MULTIPLY_ADD'; ma.inputs[1].default_value=.7*noise_amt; l.new(t.outputs[0],ma.inputs[0]); 
    sb=n.new('ShaderNodeMath'); sb.operation='SUBTRACT'; sb.inputs[1].default_value=.35*noise_amt; l.new(mr.outputs[0],sb.inputs[0]); l.new(sb.outputs[0],ma.inputs[2])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(*lin(lo),1); r.color_ramp.elements[1].color=(*lin(hi),1); l.new(ma.outputs[0],r.inputs[0]); l.new(r.outputs[0],p.inputs['Base Color']); return m
def real():
    return dict(crown=grad('crown','#edbd6e','#b0621f',1.0,1.62,rough=.42,coat=.12),heel=grad('heel','#d08c3c','#efc684',.0,.3,coat=.05),crumb=mat('crumb','#f3dcae',rough=.95,sss=.25,bump=.9,bump_scale=16,noise_scale=9,noise_amt=.06),
        patty=mat('patty','#3d1f12',rough=.36,coat=.35,bump=1,bump_scale=11,noise_scale=6,noise_amt=.3),meat=mat('meat','#6a3626',rough=.55,coat=.2,bump=1,bump_scale=15,noise_scale=10,noise_amt=.25),
        cheese=mat('cheese','#f79a10',rough=.34,sss=.3,sssr=(1,.5,.1),coat=.2),lettuce=mat('lettuce','#5f9e25',rough=.36,sss=.25,sssr=(.4,1,.2),coat=.3,noise_scale=3,noise_amt=.28,bump=.4,bump_scale=6),
        tomato=mat('tomato','#cf2413',rough=.16,sss=.25,sssr=(1,.2,.1),coat=.6),flesh=mat('flesh','#e2503a',rough=.2,sss=.4,coat=.6,noise_scale=5,noise_amt=.2,bump=.4,bump_scale=8),
        seed=mat('seed','#f8e6bd',rough=.35,sss=.2),onion=mat('onion','#f0dcec',rough=.2,sss=.4,coat=.4))
def lathe(name,prof,m,n=160,amp=0,freq=3,seed=0,out=0):
    # closed solid turned from (r,z) points on the axis at both ends
    v=[];f=[];k=len(prof)
    for r,z in prof[1:-1]:
        for i in range(n):
            a=2*math.pi*i/n; p=Vector((math.cos(a)*r,math.sin(a)*r,z)); d=noise.noise(p*freq+Vector((seed,0,0)))*amp+noise.noise(p*freq*3+Vector((seed,9,0)))*amp*.45 if amp else 0
            p+=Vector((math.cos(a),math.sin(a),.35 if z>0 else -.35))*d; v.append(p)
    rings=k-2; v+= [Vector((0,0,prof[0][1])),Vector((0,0,prof[-1][1]))]; A,B=len(v)-2,len(v)-1
    for j in range(rings-1):
        for i in range(n): f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    for i in range(n): f.append((A,(i+1)%n,i)); f.append((B,(rings-1)*n+i,(rings-1)*n+(i+1)%n))
    return mesh(name,v,f,m)
def smoothp(pts,n=10):
    # Catmull-Rom through the points
    o=[]; q=[pts[0]]+pts+[pts[-1]]
    for i in range(1,len(q)-2):
        for s in range(n):
            t=s/n; o.append(tuple(.5*((2*q[i][k])+(-q[i-1][k]+q[i+1][k])*t+(2*q[i-1][k]-5*q[i][k]+4*q[i+1][k]-q[i+2][k])*t*t+(-q[i-1][k]+3*q[i][k]-3*q[i+1][k]+q[i+2][k])*t**3) for k in (0,1)))
    return o+[pts[-1]]
def solid(o,th):
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=th; s.offset=0; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='s'); return add(o)
def layers(M,seeds=95,amp=1):
    L={}
    L['heel']=[lathe('heel',smoothp([(0,0),(.7,0),(.93,.05),(1.0,.17),(.96,.27),(.85,.3),(0,.3)]),M['heel'],amp=.012*amp)]
    # lettuce: a ruffled ring
    def leaf(z,seed,r0,r1,w):
        n,k=420,12; v=[];f=[]
        for j in range(k+1):
            t=j/k
            for i in range(n):
                a=2*math.pi*i/n; big=noise.noise(Vector((math.cos(a)*1.7,math.sin(a)*1.7,seed)))
                r=r0+(r1-r0+big*.1)*t; ruf=math.sin(a*w+seed*3+big*5)*.085*t**1.6+math.sin(a*w*2.3+seed)*.03*t**2
                v.append((math.cos(a)*r,math.sin(a)*r,z+ruf-.1*t**2.2+noise.noise(Vector((math.cos(a)*4,math.sin(a)*4,t*2+seed)))*.03))
        for j in range(k):
            for i in range(n): f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
        return solid(mesh('lettuce',v,f,M['lettuce']),.014)
    L['lettuce']=[leaf(.4,1.3,.3,1.1,17),leaf(.44,5.1,.3,1.06,21)]
    L['tomato']=[]
    for i,(x,y) in enumerate(((-.42,-.33),(.45,-.3),(0,.46))):
        o=lathe('tom',smoothp([(0,-.045),(.42,-.045),(.485,-.02),(.49,.015),(.44,.045),(0,.045)],5),M['tomato'],n=72); o.location=(x,y,.53+.012*i); o.rotation_euler=(.03*(i-1),.03,0); o.data.transform(o.matrix_basis); o.matrix_basis.identity(); L['tomato'].append(o)
    L['patty']=[lathe('patty',smoothp([(0,.6),(.75,.6),(.95,.64),(1.03,.76),(.97,.88),(.8,.93),(0,.93)]),M['patty'],n=260,amp=.05*min(amp,1.1),freq=5)]
    n=72; v=[];f=[]
    for j in range(n+1):
        for i in range(n+1):
            x,y=(i/n-.5)*1.86,(j/n-.5)*1.86; c,s=math.cos(.62),math.sin(.62); X,Y=x*c-y*s,x*s+y*c; r=math.hypot(X,Y); over=max(0,r-1.07)
            z=.97-over*1.5; k=1-over*.42; v.append((X*k,Y*k,z+noise.noise(Vector((X*2,Y*2,3)))*.012))
    for j in range(n):
        for i in range(n): a=j*(n+1)+i; f.append((a,a+1,a+n+2,a+n+1))
    L['cheese']=[solid(mesh('cheese',v,f,M['cheese']),.035)]
    L['crown']=[lathe('crown',smoothp([(0,1.0),(.8,1.0),(.95,1.03),(1.03,1.14),(1.0,1.32),(.84,1.52),(.55,1.67),(.25,1.735),(0,1.75)]),M['crown'],amp=.012*amp)]
    # seeds sit on the dome
    pr=[p for p in smoothp([(0,1.75),(.25,1.735),(.55,1.67),(.84,1.52),(1.0,1.32)])]; done=[]; S=[]
    t=0
    while len(done)<seeds and t<9000:
        t+=1; q=random.random()**.6; a=random.random()*6.283; i=min(len(pr)-2,int(q*(len(pr)-2)*.93)); r,z=pr[i]; p=Vector((math.cos(a)*r,math.sin(a)*r,z))
        if any((p-d).length<.125 for d in done): continue
        done.append(p); dr,dz=pr[i+1][0]-r,pr[i+1][1]-z; nn=Vector((-dz*math.cos(a),-dz*math.sin(a),dr)).normalized()
        o=ball((0,0,0),1,M['seed']); R=nn.to_track_quat('Z','Y').to_matrix().to_4x4()@Matrix.Rotation(random.random()*6.28,4,'Z'); o.data.transform(Matrix.Translation(p+nn*.006)@R@Matrix.Diagonal((.052,.032,.02,1))); S.append(o)
    L['seeds']=S; return L
INSIDE=dict(heel='crumb',crown='crumb',patty='meat',tomato='flesh',cheese='cheese',lettuce='lettuce',onion='onion')
def wedge(a0,a1,m,R=2.4,z0=-.5,z1=2.5):
    k=max(2,int((a1-a0)/.12)); pts=[(0,0)]+[(math.cos(a0+(a1-a0)*i/k)*R,math.sin(a0+(a1-a0)*i/k)*R) for i in range(k+1)]; n=len(pts)
    v=[(x,y,z0) for x,y in pts]+[(x,y,z1) for x,y in pts]; f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    return mesh('w',v,f,m,False)
def cut(L,M,a0,a1,parent,bev=0):
    # a slice of the burger between two angles, as real solids
    out=[]
    for name,objs in L.items():
        if name=='seeds':
            for o in objs:
                c=sum((v.co for v in o.data.vertices),Vector())/len(o.data.vertices); a=math.atan2(c.y,c.x)
                while a<a0: a+=math.tau
                if a<=a1: p=o.copy(); bpy.context.collection.objects.link(p); p.parent=parent; out.append(p)
            continue
        w=wedge(a0,a1,M[INSIDE[name]])
        for o in objs:
            p=o.copy(); p.data=o.data.copy(); bpy.context.collection.objects.link(p); p.data.materials.append(M[INSIDE[name]])
            b=p.modifiers.new('b','BOOLEAN'); b.operation='INTERSECT'; b.object=w; b.solver='EXACT'; b.material_mode='TRANSFER'
            bpy.context.view_layer.objects.active=p; bpy.context.view_layer.update(); bpy.ops.object.modifier_apply(modifier='b')
            if not len(p.data.polygons): D.objects.remove(p); continue
            p.parent=parent; out.append(p); p['layer']=name
        D.objects.remove(w)
    return out
def empty(loc=(0,0,0)):
    e=D.objects.new('e',None); bpy.context.collection.objects.link(e); e.location=loc; return e
COSTS=[('Left over',1.5),('Ingredients',4.5),('Labor',4.0),('Rent',1.5),('Utilities',.75),('Packaging',.5),('Other',2.25)]
def hide(L):
    for os_ in L.values():
        for o in os_: D.objects.remove(o)
