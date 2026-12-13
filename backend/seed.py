"""
Standalone deterministic synthetic data generator for NetraGraph.
Generates 500 fake persons, 50 FIRs, 5,000 CDR rows, 2,000 financial transactions, and 40 officers.
Usage: python backend/seed.py --out backend/seed_output.json
"""

import argparse
import json
import random
from datetime import datetime, timedelta

DISTRICTS = [
    ("Mumbai Metro", 19.0760, 72.8777),
    ("Pune Urban", 18.5204, 73.8567),
    ("Thane Corridor", 19.2183, 72.9781),
    ("Bengaluru South", 12.9716, 77.5946),
    ("Hyderabad Central", 17.3850, 78.4867),
    ("Delhi NCR", 28.6139, 77.2090),
    ("Ahmedabad West", 23.0225, 72.5714),
    ("Nagpur Junction", 21.1458, 79.0882),
]

FIRST_NAMES = ["Vikram", "Arjun", "Rohan", "Karan", "Siddharth", "Manoj", "Meera", "Priya", "Imran", "Salim"]
LAST_NAMES = ["Deshmukh", "Kulkarni", "Sharma", "Verma", "Patel", "Nair", "Reddy", "Khan", "Joshi", "Menon"]
GANGS = [
    "Western Corridor Cyber Syndicate",
    "Deccan Mule Clearing Ring",
    "Konkan Coastal Logistics Cartel",
    "Metro Transit Narcotics Cell",
    "Vindhya Hawala & Extortion Group",
]
SPECIALIZATIONS = ["cyber-crime", "narcotics", "financial fraud", "homicide", "trafficking", "organized crime"]


def generate(seed: int = 2026):
    rng = random.Random(seed)
    base_dt = datetime(2026, 1, 1, 8, 0, 0)

    officers = [
        {
            "id": f"OFF-{i+1:03d}",
            "name": f"Officer {rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}",
            "badge_no": f"NG-{2400 + i}",
            "specializations": rng.sample(SPECIALIZATIONS, 2),
            "closure_rate": round(rng.uniform(0.62, 0.94), 2),
            "current_workload": rng.randint(1, 6),
            "max_capacity": 8,
        }
        for i in range(40)
    ]

    persons = [
        {
            "id": f"PER-{i+1:04d}",
            "name": f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}",
            "district": DISTRICTS[i % len(DISTRICTS)][0],
            "phone": f"+91-98{rng.randint(10,99)}-{rng.randint(100000,999999)}",
            "gang": GANGS[i % len(GANGS)] if i < 280 else "Independent",
            "risk_score": rng.randint(35, 98),
        }
        for i in range(500)
    ]

    firs = [
        {
            "id": f"CASE-{i+1:03d}",
            "fir_number": f"FIR/2026/{1040+i}",
            "district": DISTRICTS[i % len(DISTRICTS)][0],
            "crime_type": rng.choice(["Cyber Financial Fraud", "Mule Account Laundering", "Narcotics Distribution", "Organized Extortion"]),
            "accused_ids": [persons[(i + k) % 120]["id"] for k in range(3)],
            "incident_date": (base_dt + timedelta(days=rng.randint(1, 320))).strftime("%Y-%m-%d"),
        }
        for i in range(50)
    ]

    cdrs = [
        {
            "id": f"CDR-{i+1:05d}",
            "caller_id": persons[i % 120]["id"],
            "receiver_id": persons[(i * 7 + 3) % 120]["id"],
            "duration_sec": rng.randint(12, 600),
            "timestamp": (base_dt + timedelta(minutes=i * 19)).isoformat() + "Z",
        }
        for i in range(5000)
    ]

    transactions = [
        {
            "id": f"TXN-{i+1:05d}",
            "from_person_id": persons[i % 200]["id"],
            "to_person_id": persons[(i * 3 + 1) % 200]["id"],
            "amount_inr": rng.randint(48500, 49900) if i % 25 == 0 else rng.randint(5000, 350000),
            "channel": rng.choice(["UPI", "NEFT", "RTGS", "IMPS", "Crypto"]),
            "timestamp": (base_dt + timedelta(hours=i % 7200)).isoformat() + "Z",
        }
        for i in range(2000)
    ]

    return {
        "officers": officers,
        "persons": persons,
        "firs": firs,
        "cdrs": cdrs,
        "transactions": transactions,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="backend/seed_output.json")
    args = parser.parse_args()
    data = generate()
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    print(f"Generated synthetic dataset -> {args.out}")
