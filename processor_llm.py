import os
from groq import Groq
from tenacity import retry, wait_exponential, stop_after_attempt

# --- TIER 4: LLM FALLBACK ---
# Ultimate safety net for zero-day logs

def get_api_key():
    # Reads the API key from your .env file or environment variables
    with open(".env", "r") as f:
        for line in f:
            if line.startswith("GROQ_API_KEY="):
                return line.strip().split("=")[1]
    return ""

GROQ_API_KEY = os.getenv("GROQ_API_KEY", get_api_key())

@retry(wait=wait_exponential(multiplier=1, min=2, max=10), stop=stop_after_attempt(3))
def ask_llm(log_message: str, template: str, candidate_labels: list):
    if not GROQ_API_KEY or GROQ_API_KEY == "your_key_here":
        return "Unclassified", "llm_missing_key"
        
    client = Groq(api_key=GROQ_API_KEY)
    prompt = f"Classify this log into ONE category: {', '.join(candidate_labels)}\nTemplate: {template}\nRaw: {log_message[:200]}\nReply ONLY with category name."
    
    try:
        response = client.chat.completions.create(
            model="llama3-8b-8192",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=10, temperature=0,
        )
        pred = response.choices[0].message.content.strip()
        if pred in candidate_labels:
            return pred, "llm_fallback"
        return "Unclassified", "llm_fallback"
    except Exception as e:
        print(f"LLM Error: {e}")
        raise e  # Triggers retry