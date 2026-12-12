const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_,res)=>res.json({ok:true, app:"CoupleVerse"}));

const rooms = new Map();
const makeCode = () => Math.random().toString(36).slice(2,7).toUpperCase();
function publicRoom(room) {
  return { code:room.code, players:room.players.map(p=>({name:p.name,ready:p.ready})),
    status:room.status, round:room.round, total:room.total, category:room.category,
    question:room.question, answers:room.answers, scores:room.scores,
    hostId:room.hostId, revealed:room.revealed };
}
function emitRoom(room) { io.to(room.code).emit("room:update", publicRoom(room)); }
io.on("connection", socket => {
  socket.on("room:create", ({name,adultConfirmed}, cb={}) => {
    if (!name || !name.trim()) return cb({error:"Enter your name first."});
    let code=makeCode(); while(rooms.has(code)) code=makeCode();
    const room={code,players:[{id:socket.id,name:name.trim().slice(0,24),ready:true,adultConfirmed:!!adultConfirmed}],hostId:socket.id,
      status:"lobby",round:0,total:10,category:"all",question:null,answers:{},scores:{},revealed:false,adultConfirmed:!!adultConfirmed,used:[]};
    rooms.set(code,room); socket.join(code); socket.data.room=code;
    cb({code}); emitRoom(room);
  });
  socket.on("room:join", ({code,name,adultConfirmed}, cb={}) => {
    const room=rooms.get((code||"").toUpperCase());
    if(!room) return cb({error:"Room not found. Check the invite code."});
    if(room.players.length>=2 && !room.players.some(p=>p.id===socket.id)) return cb({error:"This room already has two players."});
    if(room.category==="spicy" && !adultConfirmed && !room.adultConfirmed) return cb({error:"Both players must confirm they are 18+ for spicy mode."});
    if(!room.players.some(p=>p.id===socket.id)) room.players.push({id:socket.id,name:(name||"Player 2").trim().slice(0,24),ready:true,adultConfirmed:!!adultConfirmed});
    socket.join(room.code); socket.data.room=room.code; cb({code:room.code}); emitRoom(room);
  });
  socket.on("game:start", ({category,total}, cb={}) => {
    const room=rooms.get(socket.data.room); if(!room) return cb({error:"Join a room first."});
    if(socket.id!==room.hostId) return cb({error:"Only the room creator can start."});
    if(room.players.length!==2) return cb({error:"Waiting for your partner to join."});
    if(category==="spicy" && !room.players.every(p=>p.adultConfirmed)) return cb({error:"Both players must confirm they are 18+ before playing spicy questions."});
    room.adultConfirmed=room.players.every(p=>p.adultConfirmed);
    room.category=category; room.total=Math.min(100,Math.max(5,Number(total)||10));
    room.round=0; room.used=[]; room.answers={}; room.scores={}; room.status="playing"; room.revealed=false;
    io.to(room.code).emit("game:request-question",{category,used:room.used});
    emitRoom(room); cb({ok:true});
  });
  socket.on("game:question", ({question}) => {
    const room=rooms.get(socket.data.room); if(!room || socket.id!==room.hostId || room.status!=="playing") return;
    room.question=question; room.answers={}; room.revealed=false; emitRoom(room);
  });
  socket.on("game:answer", ({choice}) => {
    const room=rooms.get(socket.data.room); if(!room || room.status!=="playing" || room.revealed || !room.question) return;
    if(!Number.isInteger(choice)||choice < -1 || choice>3) return;
    room.answers[socket.id]=choice;
    if(Object.keys(room.answers).length===2) {
      room.revealed=true;
      const ids=room.players.map(p=>p.id);
      if(room.answers[ids[0]]>=0 && room.answers[ids[0]]===room.answers[ids[1]]) room.scores.match=(room.scores.match||0)+1;
    }
    emitRoom(room);
  });
  socket.on("game:next", (_,cb={}) => {
    const room=rooms.get(socket.data.room); if(!room) return cb({error:"Room not found."});
    if(socket.id!==room.hostId) return cb({error:"Only the room creator can continue."});
    if(!room.revealed) return cb({error:"Both players need to answer first."});
    room.round++;
    if(room.round>=room.total) { room.status="finished"; emitRoom(room); return cb({ok:true,finished:true}); }
    room.answers={}; room.revealed=false; room.question=null;
    io.to(room.code).emit("game:request-question",{category:room.category,used:room.used});
    emitRoom(room); cb({ok:true});
  });
  socket.on("game:used", ({id}) => { const room=rooms.get(socket.data.room); if(room && !room.used.includes(id)) room.used.push(id); });
  socket.on("disconnect", () => {
    const code=socket.data.room, room=rooms.get(code); if(!room) return;
    room.players=room.players.filter(p=>p.id!==socket.id);
    if(room.players.length===0) rooms.delete(code);
    else { room.status="lobby"; room.question=null; room.answers={}; room.revealed=false; room.hostId=room.players[0].id; emitRoom(room); }
  });
});
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log("CoupleVerse listening on "+PORT));
