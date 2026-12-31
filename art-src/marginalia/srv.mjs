import http from "node:http";import fs from "node:fs";import path from "node:path";
const R="./work",N="../../node_modules/three";const T={js:"text/javascript",html:"text/html",jpg:"image/jpeg",png:"image/png"};
http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split("?")[0]),f=path.normalize(u.startsWith("/three/")?N+u.slice(6):R+u);if(!f.startsWith(R)&&!f.startsWith(N)||!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{"content-type":T[f.split(".").pop()]??"application/octet-stream"});fs.createReadStream(f).pipe(s);}).listen(4555);
