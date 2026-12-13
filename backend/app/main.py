import os
import secrets
from typing import List, Optional
import jwt
import networkx as nx
import numpy as np
from fastapi import Depends, FastAPI, HTTPException, Header
from pydantic import BaseModel
from sklearn.cluster import DBSCAN
from sklearn.ensemble import IsolationForest

JWT_SECRET = os.environ.get("JWT_SECRET") or secrets.token_hex(32)
JWT_ALG = os.environ.get("JWT_ALGORITHM", "HS256")

app = FastAPI(
    title="NetraGraph – AI Criminal Network Analysis API",
    version="1.0.0",
    description="FastAPI microservice with NetworkX/Neo4j graph analytics, scikit-learn anomaly detection, and RBAC.",
)


class TokenPayload(BaseModel):
    sub: str
    role: str
    email: str


def verify_token(authorization: Optional[str] = Header(default=None)) -> TokenPayload:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Bearer token required")
    token = authorization.split(" ", 1)[1]
    try:
        data = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        return TokenPayload(sub=data["sub"], role=data["role"], email=data.get("email", ""))
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired token") from exc


class GraphEdgeInput(BaseModel):
    source: str
    target: str
    weight: float = 1.0


class DisruptionRequest(BaseModel):
    edges: List[GraphEdgeInput]
    remove_nodes: List[str]


class OutlierRequest(BaseModel):
    amounts: List[float]
    hours: List[int]


@app.get("/health")
def health():
    return {"status": "ok", "engine": "FastAPI + NetworkX + scikit-learn"}


@app.post("/graph/centralities")
def compute_centralities(edges: List[GraphEdgeInput], _user: TokenPayload = Depends(verify_token)):
    g = nx.Graph()
    for e in edges:
        g.add_edge(e.source, e.target, weight=e.weight)
    if g.number_of_nodes() == 0:
        return {"nodes": []}
    deg = nx.degree_centrality(g)
    bet = nx.betweenness_centrality(g)
    clo = nx.closeness_centrality(g)
    pr = nx.pagerank(g, alpha=0.85)
    return {
        "nodes": [
            {
                "id": n,
                "degree": round(deg[n], 4),
                "betweenness": round(bet[n], 4),
                "closeness": round(clo[n], 4),
                "pagerank": round(pr[n], 4),
            }
            for n in g.nodes()
        ]
    }


@app.post("/graph/disrupt")
def disrupt_network(req: DisruptionRequest, _user: TokenPayload = Depends(verify_token)):
    g = nx.Graph()
    for e in req.edges:
        g.add_edge(e.source, e.target, weight=e.weight)
    base_components = nx.number_connected_components(g) if g.number_of_nodes() else 0
    for node_id in req.remove_nodes:
        if g.has_node(node_id):
            g.remove_node(node_id)
    post_components = nx.number_connected_components(g) if g.number_of_nodes() else 0
    largest = max((len(c) for c in nx.connected_components(g)), default=0)
    return {
        "baseline_components": base_components,
        "post_components": post_components,
        "largest_component_size": largest,
    }


@app.post("/ml/anomalies")
def detect_anomalies(req: OutlierRequest, _user: TokenPayload = Depends(verify_token)):
    if len(req.amounts) < 5:
        return {"outliers": [], "clusters": []}
    x = np.column_stack([req.amounts, req.hours])
    iso = IsolationForest(contamination=0.05, random_state=42)
    preds = iso.fit_predict(x)
    scores = iso.decision_function(x)
    db = DBSCAN(eps=0.5, min_samples=3).fit(x)
    return {
        "outliers": [
            {"index": i, "is_outlier": bool(preds[i] == -1), "score": float(round(scores[i], 4))}
            for i in range(len(req.amounts))
        ],
        "clusters": db.labels_.tolist(),
    }
