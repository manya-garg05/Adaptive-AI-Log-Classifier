import re
from drain3 import TemplateMiner
from drain3.template_miner_config import TemplateMinerConfig

# --- LAYER 1: DRAIN3 PARSER ---
config = TemplateMinerConfig()
config.drain_sim_th = 0.4
template_miner = TemplateMiner(config=config)

def parse_log(raw_message: str):
    clean = re.sub(r"^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[\.,]?\d*\s*(\+\d{4})?\s*", "", raw_message).strip()[:500]
    result = template_miner.add_log_message(clean)
    template = result["template_mined"] if result else clean
    
    variables = {
        "has_ip": bool(re.search(r"\b\d{1,3}(\.\d{1,3}){3}\b", raw_message)),
        "has_uuid": bool(re.search(r"[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}", raw_message, re.I)),
        "has_port": bool(re.search(r"\bport\s+\d{2,5}\b", raw_message, re.I)),
        "has_path": bool(re.search(r"(/[\w\-\.]+){2,}", raw_message)),
        "num_count": len(re.findall(r"\b\d+\b", raw_message)),
        "msg_len": len(raw_message),
        "word_count": len(raw_message.split()),
    }
    return template, variables