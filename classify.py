import csv
import os
from datetime import datetime
from processor_drain import parse_log
from processor_regex import check_regex_veto
from processor_bert import evaluate_ml, CANDIDATE_LABELS, LOW_CONF
from processor_llm import ask_llm

def save_feedback(source, log_message, template, label):
    """Saves LLM-labeled logs to build a retrain dataset."""
    file_exists = os.path.isfile("data/feedback.csv")
    with open("data/feedback.csv", "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        if not file_exists:
            writer.writerow(["timestamp", "source", "log_message", "template", "label"])
        writer.writerow([datetime.now().isoformat(), source, log_message, template, label])

def run_pipeline(log_message: str, source: str = "unknown"):
    # 1. Tier 1: Regex Veto
    regex_label = check_regex_veto(log_message)
    if regex_label:
        return {"label": regex_label, "confidence": 1.0, "routed_by": "regex_veto", "template": "N/A (Matched Regex)"}
    
    # Parse template
    template, vars_dict = parse_log(log_message)
    
    # 2 & 3. Tier 2/3: Fast ML & Zero-Shot
    label, conf, route = evaluate_ml(log_message, template, vars_dict)
    
    if conf >= LOW_CONF:
        return {"label": label, "confidence": round(conf, 4), "routed_by": route, "template": template}
        
    # 4. Tier 4: LLM Fallback
    try:
        llm_label, llm_route = ask_llm(log_message, template, CANDIDATE_LABELS)
        if llm_label != "Unclassified":
            save_feedback(source, log_message, template, llm_label) # Save for future training!
        return {"label": llm_label, "confidence": 0.0, "routed_by": llm_route, "template": template}
    except:
        return {"label": "Unclassified", "confidence": 0.0, "routed_by": "llm_timeout", "template": template}