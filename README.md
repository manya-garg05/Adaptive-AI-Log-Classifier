# 🛡️ Adaptive MLOps Log Classification Pipeline

An enterprise-grade, full-stack AI application that dynamically routes system logs through a 4-Tier cascade architecture. Built to maximize classification accuracy for DevOps teams while reducing expensive LLM API costs by ~95%.

## 🧠 Architecture Breakdown

1. **Layer 1: Regex Veto (Cost: $0 | Latency: 1ms)**
   - Instantly flags known, critical patterns (e.g., "failed password").
2. **Layer 2: Fast ML Ensemble (Cost: $0 | Latency: ~50ms)**
   - Parses logs via **Drain3** to remove semantic noise (IPs, Hex).
   - Generates **Sentence-Transformer (SBERT)** and **TF-IDF** features.
   - Evaluates via a soft-voting ensemble of **Logistic Regression** & **LightGBM**.
3. **Layer 3: Zero-Shot NLI (Cost: $0 | Latency: ~300ms)**
   - Only triggers if Fast ML confidence is < 70%. Uses `facebook/bart-large-mnli` to evaluate zero-day anomalies.
4. **Layer 4: LLM Fallback (Cost: $0.01 | Latency: ~1.5s)**
   - Ultimate safety net. If all local models fail to reach 40% confidence, the parsed template is passed to **Llama-3 via Groq API**.

## 💻 Tech Stack
* **Backend:** FastAPI, Python, Scikit-Learn, LightGBM, HuggingFace Transformers
* **Frontend:** React, Vite, Recharts, Tailwind-style CSS
* **Data Engineering:** LogHub open-source datasets (OpenStack, Linux, HDFS)

## 🚀 How to Run Locally

**1. Clone the repository**
```bash
git clone https://github.com/manya-garg05/Adaptive-AI-Log-Classifier.git
cd Adaptive-AI-Log-Classifier
