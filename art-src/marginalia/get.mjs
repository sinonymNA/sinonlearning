import fs from "node:fs"; import path from "node:path"; import {execFileSync} from "node:child_process";
const S="./work/ph";
const get=(u,f)=>{fs.mkdirSync(path.dirname(f),{recursive:true}); if(!fs.existsSync(f)) execFileSync("curl",["-sSfL","-o",f,u]);};
const j=u=>JSON.parse(execFileSync("curl",["-sSf",u]));
await Promise.all([...["decorative_book_set_01","book_encyclopedia_set_01","vintage_oil_lamp","mantel_clock_01","round_spectacles","brass_candleholders","marble_bust_01","fancy_picture_frame_01"].map(async m=>{const d=j(`https://api.polyhaven.com/files/${m}`).gltf["1k"].gltf; get(d.url,`${S}/${m}/${m}.gltf`); for(const[k,v]of Object.entries(d.include)) get(v.url,`${S}/${m}/${k}`);}),
...["dark_paneled_wood","black_walnut_veneer_02","walnut_veneer","wood_table_001"].map(async t=>{const d=j(`https://api.polyhaven.com/files/${t}`);for(const k of["Diffuse","nor_gl","Rough"]){const e=d[k]?.["2k"]?.jpg??d[k]?.["1k"]?.jpg;if(e)get(e.url,`${S}/${t}/${k}.jpg`);}})]);
