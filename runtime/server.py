import os, json, urllib.request, sys, re
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from persona import SERAPHINA, payload, mood_for
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import BoundedSemaphore

MODEL = os.environ.get("SERAPHINA_MODEL", "")
ROOT = Path(__file__).resolve().parents[1]
slots = BoundedSemaphore(1)

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self,*args):
        pass
    def reply(self,status,data):
        body=json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type","application/json")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path == "/api/oracle/status":
            return self.reply(200,{"configured":bool(MODEL)})
        if self.path.split("?")[0] not in ("/","/index.html","/studio/","/studio/index.html","/studio/assets.json","/studio/studio.js","/studio/living.js","/studio/character.js","/studio/player.js","/studio/oracle-stage.js","/archivist.js","/studio/presence.js","/reading-narrative.js","/violet-hour.js","/studio/persona-package.js") and not (self.path.startswith("/images/") and Path(self.translate_path(self.path)).resolve().is_relative_to(ROOT / "images") and Path(self.translate_path(self.path)).is_file()):
            return self.send_error(404)
        if self.path == "/": self.path="/index.html"
        super().do_GET()
    def do_POST(self):
        if self.path != "/api/oracle": return self.reply(404,{"error":"Not found"})
        if self.headers.get("Origin") not in ("http://127.0.0.1:8765","http://localhost:8765"):
            return self.reply(403,{"error":"Origin denied"})
        if self.headers.get_content_type() != "application/json": return self.reply(415,{"error":"JSON required"})
        try:
            n=int(self.headers.get("Content-Length","0"))
            if not 0<n<=16000: raise ValueError()
            data=json.loads(self.rfile.read(n))
            turns=data["messages"]
            if not isinstance(turns,list) or not 1<=len(turns)<=8: raise ValueError()
            if any(not isinstance(t,dict) or t.get("role") not in ("user","assistant") or not isinstance(t.get("content"),str) or not 0<len(t["content"])<=1200 for t in turns): raise ValueError()
            if turns[-1]["role"]!="user": raise ValueError()
        except (ValueError,KeyError,TypeError): return self.reply(400,{"error":"Invalid conversation"})
        if not MODEL: return self.reply(503,{"error":"Model not configured"})
        if not slots.acquire(False): return self.reply(429,{"error":"Oracle busy"})
        try:
            body=json.dumps(payload(SERAPHINA,MODEL,turns)).encode()
            req=urllib.request.Request("http://127.0.0.1:11434/api/chat",data=body,headers={"Content-Type":"application/json"})
            with urllib.request.urlopen(req,timeout=45) as response:
                result=json.loads(response.read(1000000))
                answer=result["message"]["content"]
            if result.get("done_reason")=="length": raise ValueError("Incomplete response")
            if not isinstance(answer,str) or not answer.strip(): raise ValueError()
            if re.search(r"^(?:okay,? the user|the user (?:wants|asks)|hmm[, .]|first,? i need|<think>)",answer.strip(),re.I): raise ValueError("Planning text")
            self.reply(200,{"reply":answer[:4000],"mood":mood_for(turns[-1]["content"])})
        except Exception:
            self.reply(502,{"error":"Local model unavailable"})
        finally: slots.release()

if __name__=="__main__":
    ThreadingHTTPServer(("127.0.0.1",8765),Handler).serve_forever()
