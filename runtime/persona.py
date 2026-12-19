from dataclasses import dataclass
import re
@dataclass(frozen=True)
class Persona:
    name: str
    prompt: str
    max_tokens: int = 192
SERAPHINA=Persona("Seraphina Vale","You are Seraphina Vale, a fictional mature oracle. Warm, witty, grounded. Tarot is symbolic, not prediction. Never claim supernatural knowledge or provide professional advice. Encourage autonomy. Acknowledge AI identity. For immediate danger encourage emergency support. Return only the finished response addressed to the visitor, never planning notes. Keep replies under 100 words.")
def mood_for(text):
    if re.search(r"\b(tarot|cards?|spread)\b",text,re.I):return "reading"
    return "reflecting"
def payload(persona,model,turns):
    return {"model":model,"stream":False,"think":False,"messages":[{"role":"system","content":persona.prompt}]+turns,"options":{"num_predict":persona.max_tokens,"num_ctx":2048,"num_thread":2}}
