import argparse,json,time,urllib.request
p=argparse.ArgumentParser()
p.add_argument("--backend",choices=["ollama","llamacpp"],default="ollama")
p.add_argument("--model",required=True)
p.add_argument("--runs",type=int,default=3)
a=p.parse_args()
for i in range(a.runs):
    messages=[{"role":"system","content":"You are a fictional reflective guide. Give practical, concise advice."},{"role":"user","content":"In three short sentences, explain how to approach a difficult creative decision."}]
    if a.backend=="ollama":
        url="http://127.0.0.1:11434/api/chat"
        data={"model":a.model,"messages":messages,"stream":False,"think":False,"options":{"num_ctx":2048,"num_thread":2,"num_predict":96,"temperature":0}}
    else:
        url="http://127.0.0.1:8081/v1/chat/completions"
        data={"model":a.model,"messages":messages,"stream":False,"max_tokens":96,"temperature":0}
    start=time.monotonic()
    with urllib.request.urlopen(urllib.request.Request(url,data=json.dumps(data).encode(),headers={"Content-Type":"application/json"}),timeout=180) as response:r=json.load(response)
    elapsed=time.monotonic()-start
    tokens=r.get("eval_count",r.get("usage",{}).get("completion_tokens",0))
    print(json.dumps({"backend":a.backend,"run":i+1,"seconds":round(elapsed,2),"tokens":tokens,"end_to_end_tps":round(tokens/elapsed,2),"response":r.get("message",{}).get("content") if a.backend=="ollama" else r["choices"][0]["message"]["content"]}),flush=True)
