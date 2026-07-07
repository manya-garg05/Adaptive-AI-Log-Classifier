import numpy as np
import scipy.sparse as sp
import joblib
from sentence_transformers import SentenceTransformer
from transformers import pipeline

# --- TIER 2 & 3: FAST ML & ZERO-SHOT ENSEMBLE ---

# 1. Load all saved Kaggle models into memory
try:
    clf_lr = joblib.load("models/clf_logreg.joblib")
    clf_lgb = joblib.load("models/clf_lightgbm.joblib")
    tfidf = joblib.load("models/tfidf_vectorizer.joblib")
    scaler = joblib.load("models/scaler.joblib")
    le = joblib.load("models/label_encoder.joblib")
    sbert_model = SentenceTransformer("models/sbert_model")
    zsl_clf = pipeline("zero-shot-classification", model="facebook/bart-large-mnli")
    print("✅ All ML Models loaded successfully!")
except Exception as e:
    print(f"⚠️ Warning: Could not load models. Did you put them in the 'models' folder? Error: {e}")

# Setup constants
CANDIDATE_LABELS = [c for c in le.classes_ if c != "Unclassified"]
HIGH_CONF, LOW_CONF = 0.70, 0.40
w_lr, w_lgb, w_zsl = 0.10, 0.20, 0.70 

def evaluate_ml(log_message: str, template: str, vars_dict: dict):
    # Prepare features
    sbert_vec = sbert_model.encode([template], normalize_embeddings=True)
    tfidf_vec = tfidf.transform([log_message])
    
    var_vec = np.array([[
        float(vars_dict["has_ip"]), float(vars_dict["has_uuid"]), float(vars_dict["has_port"]), 
        float(vars_dict["has_path"]), vars_dict["num_count"], vars_dict["msg_len"], vars_dict["word_count"]
    ]], dtype=np.float32)
    var_vec[:, 4:7] = scaler.transform(var_vec[:, 4:7])
    lgb_vec = sp.hstack([tfidf_vec, sp.csr_matrix(var_vec)])
    
    # Fast ML (LogReg + LightGBM)
    p_lr, p_lgb = clf_lr.predict_proba(sbert_vec)[0], clf_lgb.predict_proba(lgb_vec)[0]
    fast_ens_prob = (w_lr * p_lr + w_lgb * p_lgb) / (w_lr + w_lgb)
    conf = float(fast_ens_prob.max())
    
    if conf >= HIGH_CONF:
        return le.classes_[int(np.argmax(fast_ens_prob))], conf, "ensemble_fast"
        
    # Lazy Zero-Shot ML (Runs only if Fast ML is unsure)
    zsl_res = zsl_clf(template, CANDIDATE_LABELS, multi_label=False)
    p_zsl = np.array([dict(zip(zsl_res["labels"], zsl_res["scores"])).get(c, 0.0) for c in le.classes_])
    
    p_ens = w_lr * p_lr + w_lgb * p_lgb + w_zsl * p_zsl
    final_conf, label = float(p_ens.max()), le.classes_[int(np.argmax(p_ens))]
    
    return label, final_conf, "ensemble_zsl"