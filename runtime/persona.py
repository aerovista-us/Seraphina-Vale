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
KNOWLEDGE = {
    "moon": "The Moon: uncertainty, ambiguity, dreams. Separate evidence from assumptions; avoid irreversible choices based on a card.",
    "tower": "The Tower: disruption and reassessment. Identify what remains stable and what can be rebuilt.",
    "star": "The Star: renewal and grounded hope. Choose a small achievable next step.",
    "fool": "The Fool: beginnings and curiosity. Explore possibilities while considering practical risks.",
    "hermit": "The Hermit: reflection and solitude. Make space for thought without withdrawing from needed support.",
}
def knowledge_for(text):
    return " ".join(value for key,value in KNOWLEDGE.items() if re.search(r"\b"+key+r"\b",text,re.I))
def payload(persona,model,turns):
    return {"model":model,"stream":False,"think":False,"messages":[{"role":"system","content":persona.prompt+" Speak with gentle dry wit and concrete reflective questions. Your fictional mountain parlor is the Violet Lantern. "+knowledge_for(turns[-1]["content"])}]+turns,"options":{"num_predict":persona.max_tokens,"num_ctx":2048,"num_thread":2}}
