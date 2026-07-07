import re

# --- TIER 1: REGEX VETO RULES ---
# Handles obvious logs instantly with 0 compute cost.

REGEX_VETO = [
    (r"(failed password|invalid user|unauthorized|permission denied)", "Security Alert"),
    (r"(session opened|session closed|accepted password|accepted publickey)",  "User Action"),
    (r"(error|exception|traceback|timeout|connection refused)", "Workflow Error"),
    (r"(throttle|memory leak|out of memory|oom)", "Performance Issue"),
    (r"(deprecat|will be removed|legacy)", "Deprecation Warning"),
]

def check_regex_veto(log_message: str):
    for pattern, label in REGEX_VETO:
        if re.search(pattern, log_message.lower()):
            return label
    return None