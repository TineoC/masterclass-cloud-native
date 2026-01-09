import concurrent.futures
import time
import requests
import random
import sys
import os

# Configuration via Env Vars or Defaults
ACCOUNT_URL = os.getenv("ACCOUNT_SERVICE_URL", "http://account-service.ns-backend.svc.cluster.local:8081")
INGESTION_URL = os.getenv("INGESTION_SERVICE_URL", "http://transfer-ingestion.ns-backend.svc.cluster.local:8080")
VALIDATION_URL = os.getenv("VALIDATION_SERVICE_URL", "http://validation-service.ns-backend.svc.cluster.local:8082")
FRONTEND_URL = os.getenv("FRONTEND_SERVICE_URL", "http://banking-frontend.ns-frontend.svc.cluster.local:80")

print(f"Targets:\n Account: {ACCOUNT_URL}\n Ingestion: {INGESTION_URL}\n Validation: {VALIDATION_URL}\n Frontend: {FRONTEND_URL}")

def wait_for_service(url, timeout=60):
    start = time.time()
    print(f"Waiting for {url} to be ready...")
    while time.time() - start < timeout:
        try:
            # Try health or root or ready
            endpoints = ["/health", "/ready", "/", "/ping"]
            for ep in endpoints:
                try:
                    resp = requests.get(f"{url}{ep}", timeout=2)
                    if resp.status_code == 200:
                        print(f"Service {url} is ready!")
                        return True
                except:
                    continue
        except Exception:
            pass
        time.sleep(2)
        print(".", end="", flush=True)
    print(f"Service {url} timed out.")
    return False

import threading

# Global stats
stats = {
    "account_tx_ok": 0, "account_tx_err": 0,
    "ingestion_ok": 0, "ingestion_err": 0,
    "validation_ok": 0, "validation_err": 0,
    "frontend_ok": 0, "frontend_err": 0
}
stats_lock = threading.Lock()

def update_stats(key, success):
    with stats_lock:
        if success: stats[f"{key}_ok"] += 1
        else: stats[f"{key}_err"] += 1

def create_user(username):
    return f"user-load-{username}"

def create_account(user_id, currency):
    try:
        resp = requests.post(f"{ACCOUNT_URL}/api/v1/accounts?user_id={user_id}", json={
            "type": "checking",
            "currency": currency
        }, timeout=5)
        if resp.status_code == 201:
            return resp.json()["id"]
    except Exception as e:
        pass 
    return None

def task_account_tx(account_id):
    try:
        amount = random.uniform(-50, 50)
        resp = requests.post(f"{ACCOUNT_URL}/api/v1/transactions", json={
            "account_id": account_id,
            "amount": amount
        }, timeout=5)
        update_stats("account_tx", resp.status_code == 200)
    except:
        update_stats("account_tx", False)

def task_ingestion(from_acc, to_acc):
    try:
        amount = random.uniform(1, 100)
        resp = requests.post(f"{INGESTION_URL}/api/v1/transfers", json={
            "from_account": from_acc,
            "to_account": to_acc,
            "amount": amount,
            "currency": "USD"
        }, timeout=5)
        update_stats("ingestion", resp.status_code == 200 or resp.status_code == 202)
    except:
        update_stats("ingestion", False)

def task_validation():
    try:
        amount = random.uniform(1, 1000)
        resp = requests.post(f"{VALIDATION_URL}/validate", json={
            "from_currency": "USD",
            "to_currency": "USD",
            "amount": amount
        }, timeout=5)
        update_stats("validation", resp.status_code == 200)
    except:
        update_stats("validation", False)

def task_frontend():
    try:
        resp = requests.get(FRONTEND_URL, timeout=5)
        update_stats("frontend", resp.status_code == 200)
    except:
        update_stats("frontend", False)

def load_test(num_users=50, duration_seconds=300):
    print(f"\n🚀 Starting Load Test with {num_users} users for {duration_seconds}s...")
    
    accounts = []
    failed_accounts = 0
    print("🛠 Seeding accounts...")
    for i in range(num_users):
        uid = create_user(f"test-{i}")
        aid = create_account(uid, "USD")
        if aid:
            accounts.append(aid)
        else:
            failed_accounts += 1
    
    print(f"✅ Seeding complete. {len(accounts)} accounts ready ({failed_accounts} failed).")
    if len(accounts) == 0:
        print("❌ No accounts created! Aborting load test.")
        return
    print(f"📊 Tracking progress every 5 seconds...\n")

    start_time = time.time()
    last_report = start_time
    
    with concurrent.futures.ThreadPoolExecutor(max_workers=num_users*2) as executor:
        while time.time() - start_time < duration_seconds:
            curr_time = time.time()
            if curr_time - last_report >= 5:
                elapsed = int(curr_time - start_time)
                with stats_lock:
                    print(f"[Elapsed: {elapsed}s] Account: {stats['account_tx_ok']}✅/{stats['account_tx_err']}❌ | Ingestion: {stats['ingestion_ok']}✅/{stats['ingestion_err']}❌ | Validation: {stats['validation_ok']}✅/{stats['validation_err']}❌")
                last_report = curr_time

            futures = []
            # Batch tasks
            if accounts:
                for _ in range(num_users // 2):
                     futures.append(executor.submit(task_account_tx, random.choice(accounts)))
            if len(accounts) >= 2:
                for _ in range(num_users // 4):
                    a1, a2 = random.sample(accounts, 2)
                    futures.append(executor.submit(task_ingestion, a1, a2))
            for _ in range(num_users // 4):
                futures.append(executor.submit(task_validation))
            
            # Wait for batch to prevent hammering local resources too hard
            concurrent.futures.wait(futures, timeout=2)

    print("\n🏁 Duration reached. Waiting for final async processing to settle...")
    time.sleep(10) # Cooling period

    print("\n" + "="*40)
    print("🏆 FINAL LOAD TEST SUMMARY")
    print("="*40)
    with stats_lock:
        for k, v in stats.items():
            print(f"{k.ljust(20)}: {v}")
    print("="*40 + "\n")

# Main execution
if __name__ == "__main__":
    wait_for_service(ACCOUNT_URL, 60)
    wait_for_service(INGESTION_URL, 20)
    wait_for_service(VALIDATION_URL, 20)
    wait_for_service(FRONTEND_URL, 20)
    load_test(num_users=100, duration_seconds=120)
