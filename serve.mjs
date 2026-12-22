import http from 'http';import fs from 'fs';import path from 'path';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ics':'text/calendar','.webmanifest':'application/manifest+json'};
http.createServer((q,s)=>{const f=path.join('app',path.normalize('/'+decodeURIComponent(q.url.split('?')[0])).replace(/\/$/,'/index.html'));fs.readFile(f,(e,b)=>{s.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'text/plain'});s.end(b)})}).listen(8123,'127.0.0.1');
