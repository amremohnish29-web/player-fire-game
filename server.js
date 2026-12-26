const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const rooms=new Map(), token=()=>crypto.randomBytes(16).toString('hex');
setInterval(()=>{let n=Date.now();for(let [k,r] of rooms){for(let [id,p] of r.players)if(n-p.seen>20000)r.players.delete(id);if(!r.players.has(r.host)||n-r.created>7200000)rooms.delete(k)}},3000);
http.createServer((req,res)=>{res.setHeader('Cache-Control','no-store');function send(o,s=200){res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(o))}
if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'game.html')))}
if(req.method!=='POST'||req.url!=='/api')return send({error:'Not found'},404);
let body='';req.on('data',c=>{body+=c;if(body.length>60000)req.destroy()});req.on('end',()=>{try{let a=JSON.parse(body);
if(a.action==='create'||a.action==='join'){let code=a.action==='create'?crypto.randomBytes(3).toString('hex').toUpperCase():String(a.code).toUpperCase(),r=rooms.get(code),id=token();
if(a.action==='create'){r={started:false,difficulty:'normal',bots:a.bots!==false,map:a.map==='harbor'?'harbor':'valley',mode:['royale','tdm','waves','pffa','pteams','pbr'].includes(a.mode)?a.mode:'royale',host:id,players:new Map(),world:null,events:[],created:Date.now(),ended:false};rooms.set(code,r)}
if(!r||r.started||r.ended||r.players.size>=6)return send({error:'Room unavailable or full.'});
let slot=0;while([...r.players.values()].some(p=>p.slot===slot))slot++;let team=slot%2;r.players.set(id,{id,slot,team,vote:'normal',weapon:['pulse','vortex','nova'].includes(a.weapon)?a.weapon:'pulse',name:String(a.name||'Player').slice(0,16),x:0,z:0,a:0,hp:100,seen:Date.now()});return send({code,id,slot,team,mode:r.mode,bots:r.bots,map:r.map,host:r.host===id})}
let r=rooms.get(a.code),p=r?.players.get(a.id);if(!p)return send({error:'Room disconnected.'});
p.seen=Date.now();if(a.action==='status')return send({started:r.started,difficulty:r.difficulty,players:[...r.players.values()].map(({id,name,slot,team,vote})=>({id,name,slot,team,vote}))});
if(a.action==='vote'&&!r.started){p.vote=['easy','normal','hard'].includes(a.vote)?a.vote:'normal';return send({ok:true})}
if(a.action==='begin'&&a.id===r.host&&!r.started){if(r.mode.startsWith('p')&&r.players.size<2)return send({error:'PvP ke liye 2 players chahiye.'});let votes=[...r.players.values()].map(p=>p.vote),count=x=>votes.filter(v=>v===x).length;r.difficulty=['normal','easy','hard'].sort((a,b)=>count(b)-count(a)||(b===p.vote?1:0)-(a===p.vote?1:0))[0];r.started=true;return send({ok:true})}
if(a.action==='leave'){r.players.delete(a.id);if(a.id===r.host)rooms.delete(a.code);return send({ok:true})}
if(a.action==='sync'){p.seen=Date.now();if(['pulse','vortex','nova'].includes(a.weapon))p.weapon=a.weapon;if(a.player){for(let k of ['x','z','a','hp','ammo','reserve'])if(Number.isFinite(a.player[k]))p[k]=a.player[k]}
if(a.id===r.host&&a.world){r.world=a.world;if(a.ended)r.ended=true}
if(Array.isArray(a.events))for(let e of a.events.slice(0,20))r.events.push({...e,from:a.id,time:Date.now()});
let events=r.events.filter(e=>e.to===a.id);r.events=r.events.filter(e=>e.to!==a.id&&Date.now()-(e.time||Date.now())<10000);
return send({world:r.world,players:[...r.players.values()].map(({seen,...p})=>p),events,host:r.host,ended:r.ended})}
send({error:'Unknown action'})}catch(e){send({error:'Invalid request'},400)}})
}).listen(Number(process.env.PORT)||8766,'0.0.0.0',()=>{console.log('Game server started');for(let nets of Object.values(os.networkInterfaces()))for(let n of nets)if(n.family==='IPv4'&&!n.internal)console.log('Friends on same Wi-Fi: http://'+n.address+':8766');console.log('Keep window open.')});
