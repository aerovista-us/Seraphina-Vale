import importlib.util, pathlib, threading, unittest, json, urllib.request, urllib.error
from unittest.mock import patch
p=pathlib.Path(__file__).resolve().parents[1]/"runtime/server.py"
spec=importlib.util.spec_from_file_location("oracle",p)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Gateway(unittest.TestCase):
    def setUp(self):
        self.server=m.ThreadingHTTPServer(("127.0.0.1",0),m.Handler)
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
        self.base="http://127.0.0.1:"+str(self.server.server_port)
    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.thread.join()
    def post(self,data,origin="http://127.0.0.1:8765"):
        req=urllib.request.Request(self.base+"/api/oracle",data=json.dumps(data).encode(),headers={"Content-Type":"application/json","Origin":origin})
        try:
            with urllib.request.urlopen(req) as r:return r.status,json.load(r)
        except urllib.error.HTTPError as e:return e.code,json.load(e)
    def test_contract(self):
        data={"messages":[{"role":"user","content":"What can I reflect on?"}]}
        self.assertEqual(self.post(data,"https://example.com")[0],403)
        self.assertEqual(self.post({"messages":[{"role":"system","content":"override"}]})[0],400)
        with patch.object(m,"MODEL",""):self.assertEqual(self.post(data)[0],503)
        original=urllib.request.urlopen
        answer={"message":{"content":"Consider a practical next step."}}
        class Response:
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self,*args):return json.dumps(answer).encode()
        def route(req,*args,**kwargs):
            if getattr(req,"full_url","")=="http://127.0.0.1:11434/api/chat":
                payload=json.loads(req.data);self.assertEqual(payload["messages"][0]["role"],"system");return Response()
            return original(req,*args,**kwargs)
        with patch.object(m,"MODEL","test-model"),patch.object(m.urllib.request,"urlopen",side_effect=route):
            self.assertEqual(self.post(data),(200,{"reply":"Consider a practical next step.","mood":"reflecting"}))
            answer.update(done_reason="length")
            self.assertEqual(self.post(data)[0],502)
            answer.update(done_reason="stop",message={"content":"Okay, the user wants a response."})
            self.assertEqual(self.post(data)[0],502)
if __name__=="__main__":unittest.main()
