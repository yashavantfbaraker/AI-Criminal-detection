import os
from celery import Celery

REDIS_URL = os.environ.get("REDIS_URL", "redis://redis:6379/0")
celery_app = Celery("netragraph", broker=REDIS_URL, backend=REDIS_URL)


@celery_app.task(name="netragraph.ingest_batch")
def ingest_batch(source_id: str, record_count: int) -> dict:
    return {"source_id": source_id, "processed": record_count, "status": "completed"}


@celery_app.task(name="netragraph.recompute_graph")
def recompute_graph() -> dict:
    return {"status": "graph_centralities_refreshed"}
