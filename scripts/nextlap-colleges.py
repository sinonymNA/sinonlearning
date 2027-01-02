import json,csv,io,zipfile,re,statistics as st,collections,hashlib,urllib.parse
# Makes public/nextlap/colleges.json. Usage: python3 -I scripts/nextlap-colleges.py <folder of downloads>/ (what belongs in it: NEXTLAP.md, "Where the facts come from").
import sys; S=sys.argv[1]
import os; N=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','.nextlap','')
tr=json.load(open(S+'gov/track.json')); inst={r['unitid']:r for r in json.load(open(S+'gov/inst.json'))}
wd={int(k):v for k,v in json.load(open(S+'wd.json')).items()}
mk=json.load(open(N+'marks.json'))
P4="""Boston College|Clemson University|Duke University|Florida State University|Georgia Institute of Technology-Main Campus|University of Louisville|University of Miami|University of North Carolina at Chapel Hill|North Carolina State University at Raleigh|University of Notre Dame|University of Pittsburgh-Pittsburgh Campus|Southern Methodist University|Stanford University|Syracuse University|University of Virginia-Main Campus|Virginia Polytechnic Institute and State University|Wake Forest University|University of California-Berkeley
University of Illinois Urbana-Champaign|Indiana University-Bloomington|University of Iowa|University of Maryland-College Park|University of Michigan-Ann Arbor|Michigan State University|University of Minnesota-Twin Cities|University of Nebraska-Lincoln|Ohio State University-Main Campus|University of Oregon|Pennsylvania State University-Main Campus|Purdue University-Main Campus|Rutgers University-New Brunswick|University of California-Los Angeles|University of Southern California|University of Washington-Seattle Campus|University of Wisconsin-Madison
University of Arizona|Arizona State University Campus Immersion|Baylor University|Brigham Young University|University of Central Florida|University of Cincinnati-Main Campus|University of Colorado Boulder|University of Houston|Iowa State University|University of Kansas|Kansas State University|Oklahoma State University-Main Campus|Texas Christian University|Texas Tech University|University of Utah|West Virginia University
The University of Alabama|University of Arkansas|Auburn University|University of Florida|University of Georgia|University of Kentucky|Louisiana State University and Agricultural & Mechanical College|University of Mississippi|Mississippi State University|University of Missouri-Columbia|University of Oklahoma-Norman Campus|University of South Carolina-Columbia|The University of Tennessee-Knoxville|The University of Texas at Austin|Texas A&M University-College Station|Vanderbilt University""".replace('\n','|').split('|')
IVY="Brown University|Columbia University in the City of New York|Cornell University|Dartmouth College|Harvard University|University of Pennsylvania|Princeton University|Yale University".split('|')
names={r['institution_name'] for r in tr}
for n in P4+IVY:
    if n not in names: print('missing',n,[x for x in names if n.split()[-1].split('-')[0] in x][:6])
def level(r):
    c=r['classification_name'] or ''; n=r['institution_name']
    if n in IVY: return 'IVY'
    if n in P4: return 'P4'
    if 'Division I-' in c or c.startswith('NCAA Division I '): return 'D1'
    if 'NCAA Division II ' in c: return 'D2'
    if 'NCAA Division III' in c: return 'D3'
    if c.startswith('NAIA'): return 'NAIA'
    if 'NJCAA' in c or 'CCCAA' in c or 'NWAC' in c: return 'JUCO'
    return 'OTH'
cols=['LATITUDE','LONGITUDE','UGDS','ADM_RATE','C150_4_POOLED','C150_4','C150_L4','NPT4_PUB','NPT4_PRIV','TUITIONFEE_IN','TUITIONFEE_OUT','COSTT4_A','MD_EARN_WNE_P10','INSTURL','NPCURL','HBCU','RELAFFIL','LOCALE','CONTROL','SAT_AVG','DEBT_MDN']
sc={}; 
z=zipfile.ZipFile(S+'gov/inst.zip'); ids={r['unitid'] for r in tr}
with z.open('Most-Recent-Cohorts-Institution.csv') as f:
    rd=csv.DictReader(io.TextIOWrapper(f,'utf-8-sig'))
    pc=[c for c in rd.fieldnames if re.match(r'PCIP\d\d$',c)]
    cols=[c for c in cols if c in rd.fieldnames]
    for r in rd:
        u=int(r['UNITID'])
        if u in ids: sc[u]={**{c:r[c] for c in cols},'p':{c[4:]:r[c] for c in pc}}
print('scorecard',len(sc),'of',len(ids))
num=lambda v:(None if v in(None,'','NA','NULL','PrivacySuppressed','PS') else float(v))
out={}
for r in tr:
    u=r['unitid']; d=out.get(u)
    m,w=r['SUM_PARTIC_MEN'] or 0,r['SUM_PARTIC_WOMEN'] or 0
    if d: d['tm']=max(d.get('tm',0),m); d['tw']=max(d.get('tw',0),w); continue
    s=sc.get(u,{}); i=inst.get(u,{}); v=wd.get(u,{})
    g=num(s.get('C150_4_POOLED')) or num(s.get('C150_4')) or num(s.get('C150_L4'))
    p=sorted(((float(x),k) for k,x in s.get('p',{}).items() if num(x)),reverse=True)
    d={'id':u,'n':r['institution_name'],'c':r['city_txt'],'s':r['state_cd'],'l':level(r),'k':(r['classification_name'] or '').strip(),'o':int(num(s.get('CONTROL')) or (1 if 'Public' in r['sector_name'] else 2)),'two':1 if '2-year' in r['sector_name'] else 0,'tm':m,'tw':w}
    f=lambda k,x,nd=0: d.__setitem__(k,(round(x,nd) if nd else round(x))) if x is not None else None
    f('la',num(s.get('LATITUDE')),3); f('lo',num(s.get('LONGITUDE')),3); f('ug',num(s.get('UGDS')) or r['EFTotalCount'])
    a=num(s.get('ADM_RATE')); f('ad',a*100 if a else None); f('gr',g*100 if g else None)
    np=num(s.get('NPT4_PUB')); np=np if np is not None else num(s.get('NPT4_PRIV')); f('np',np)
    f('ti',num(s.get('TUITIONFEE_IN'))); f('to',num(s.get('TUITIONFEE_OUT'))); f('er',num(s.get('MD_EARN_WNE_P10'))); 
    if s.get('HBCU')=='1': d['hb']=1
    L=num(s.get('LOCALE')); 
    if L and L>0: d['lc']=int(L)//10
    if s.get('INSTURL') not in (None,'','NA'): d['w']=re.sub(r'^https?://|/$','',s['INSTURL'])
    if s.get('NPCURL') not in (None,'','NA'): d['q']=re.sub(r'^https?://','',s['NPCURL'])
    if p: d['mj']=''.join(k for x,k in p if x>=.005); d['mp']=[round(x*100) for x,k in p[:5]]
    if i.get('STUDENTAID_TOTAL') and i.get('UNDUP_CT_PARTIC_MEN') is not None:
        t=(i['UNDUP_CT_PARTIC_MEN'] or 0)+(i['UNDUP_CT_PARTIC_WOMEN'] or 0)
        if t: d['aa']=round(i['STUDENTAID_TOTAL']/t)
    if v.get('img'): d['i']=urllib.parse.unquote(v['img'].split('FilePath/')[1])
    if v.get('art'): d['wk']=urllib.parse.unquote(v['art'].split('/wiki/')[1])
    if v.get('inc') and re.match(r'1[6-9]|20',v['inc']): d['y']=int(v['inc'][:4])
    out[u]=d
byn=collections.defaultdict(list)
for d in out.values(): byn[d['n']].append(d)
fixn={'University of St. Thomas':227863}
lab={}
for n,m in mk.items():
    d=out[fixn[n]] if n in fixn else (byn[n][0] if len(byn.get(n,[]))==1 else None)
    if not d: print('NO MATCH',n,[x['n'] for x in out.values() if n[:12] in x['n']]); continue
    if d['l']=='IVY' and False: pass
    d['mk']={k:m[k] for k in('y','u','l','m','w','n') if m.get(k)}
    lab[d['l']]=lab.get(d['l'],0)+1
print('sheets by level',lab)
LINK={139931:('https://gseagles.com/documents/2026/7/20/2026_Recruitig_Standards.pdf',2026),218724:('https://goccusports.com/documents/2022/8/25/Updated_Scholarship_Standards__1_.pdf',2022),220862:('https://gotigersgo.com/news/2020/9/22/mens-track-and-field-track-and-field-announces-standards-for-walk-ons',2020),486840:('https://ksuowls.com/documents/2016/2/23/Scholarship_Standards_1_.pdf',2016),140447:('https://mercerbears.com/documents/2018/3/7/WTF_Standards.pdf',2018)}
for u,(l,y) in LINK.items(): out[u]['ml']=[l,y]
# medians by level
F={'HJ','PV','LJ','TJ','SP','DT','HT','JT','MU'}
est={}
# which of a school's columns may speak for which step
for lv in ('P4','D1','IVY','D2','NAIA','D3'):
    g=[d['mk'] for d in out.values() if d['l']==lv and 'mk' in d]; e={'n':len(g),'m':{},'w':{}}
    for s in 'mw':
        vals=collections.defaultdict(lambda:collections.defaultdict(list))
        for m in g:
            for ev,x in m.get(s,{}).items():
                for L,v in x.items():
                    la=m['l'][L].lower()
                    if L=='3' and 'begin' in la: continue
                    vals[ev][L].append(v)
        for ev,x in vals.items():
            o={L:(round(st.median(v),2)) for L,v in x.items() if len(v)>=(3 if lv in("P4","D1","D2") else 2)}
            sg=-1 if ev in F else 1
            # a school that lists only one step can tip a median past its neighbour: then the middle wins
            q=sorted(o)
            if any((o[b]-o[a])*sg<0 for a,b in zip(q,q[1:])):
                o2={L:None for L in q}; vs=sorted(o.values(),reverse=sg<0)
                o=dict(zip(q,vs))
            if o: e[s][ev]=o
    est[lv]=e
    print(lv,len(g),json.dumps(e['m'].get('100')),json.dumps(e['w'].get('100')),json.dumps(e['m'].get('SP')),json.dumps(e['w'].get('DT')),'m events',len(e['m']),'w',len(e['w']))
L=sorted(out.values(),key=lambda d:d['n'])
print(len(L),collections.Counter(d['l'] for d in L)); 
for k in ('la','ug','ad','gr','np','to','er','mj','i','wk','y','aa','w','q'): print(k,sum(k in d for d in L),end=' ')
import hashlib
for d in L:
    if d.get('i'): d['i']=d['i'].replace(' ','_'); d['ih']=hashlib.md5(d['i'].encode()).hexdigest()[:2]
js=json.dumps({'v':'2027-01-02','est':est,'schools':L},ensure_ascii=False,separators=(',',':'))
import os; os.makedirs('/home/user/sinonlearning/public/nextlap',exist_ok=True)
open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','public','nextlap','colleges.json'),'w').write(js); import gzip; print('\nbytes',len(js),len(gzip.compress(js.encode())))
