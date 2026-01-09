# CloudBank HPA Demo (Cloud Native Masterclass)

This project demonstrates **Horizontal Pod Autoscaling (HPA)** in Kubernetes using a microservices-based banking application. It showcases how to handle scale across the entire stack.

## Architecture

- **Microservices**:
  - **Account Service** (Go): Manages accounts and transactions (Postgres).
  - **Ingestion Service** (Go): Handles high-volume transfers (Kafka).
  - **Validation Service** (Go): Validates transaction rules.
  - **Processor Service** (Go): Async transaction processing (Kafka -> DB).
  - **Frontend** (React): UI served via Nginx.
- **Infrastructure**: Kind, Kafka, Zookeeper, Postgres.
- **Orchestration**: Helm Charts.
- **Monitoring**: Prometheus, Grafana, Metrics Server.
- **Visualization**: kube-ops-view.

## Prerequisites

- Docker
- Kind (`brew install kind`)
- Kubectl (`brew install kubectl`)
- Helm (`brew install helm`)

## One-Click Setup

Run the setup script to create the cluster, build images, and deploy the stack:

```bash
./cloudbank-demo/infra/setup-helm-demo.sh
```

## Dashboard Access

| Service | URL | Description |
|---------|-----|-------------|
| **kube-ops-view** | [http://localhost:30000](http://localhost:30000) | Visual cluster state (Nodes/Pods) |
| **Frontend** | [http://localhost:30080](http://localhost:30080) | Banking App UI |
| **Grafana** | [http://localhost:3000](http://localhost:3000) | Metrics Dashboard |

*Note: For Grafana, you may need to port-forward if not exposed:*
```bash
kubectl port-forward -n monitoring svc/kube-prometheus-stack-grafana 3000:80
```
User: `admin`. Password:
```bash
kubectl get secret --namespace monitoring kube-prometheus-stack-grafana -o jsonpath="{.data.admin-password}" | base64 --decode ; echo
```

## Running the Full Scale Demo

### 1. Observe Baseline
Check `kube-ops-view`. You should see 1 pod for each service.

### 2. Trigger Full Load Test
We have a load generator that targets **ALL** services simultaneously to simulate a peak traffic event.

```bash
helm upgrade --install cloudbank ./cloudbank-demo/charts/cloudbank \
  --namespace default \
  --set loadTest.enabled=true
```

View the load generator logs:
```bash
kubectl logs -l app=load-test -f
```

### 3. Watch Scaling
Monitor the HPA for all services:

```bash
kubectl get hpa -w
```

As CPU usage spikes >50% across the board (due to the load generator hitting Account, Ingestion, and Validation services), Kubernetes will launch new pods to handle the traffic. Watch them populate the `kube-ops-view` dashboard!

### 4. Stop Load Test
Disable the job to cool down:

```bash
helm upgrade --install cloudbank ./cloudbank-demo/charts/cloudbank \
  --namespace default \
  --set loadTest.enabled=false
```