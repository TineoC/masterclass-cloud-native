# CloudBank Demo - Simplified

A simplified microservices banking demo running on Kubernetes with minimal dependencies.

## Architecture

**Core Services:**
- `account-service`: Account management API (Go)
- `validation-service`: Transaction validation service (Go)
- `transfer-service`: Transfer service that processes transfers (Go, HTTP-based, no Kafka)
- `banking-frontend`: React frontend application
- `postgres`: PostgreSQL database with pgbouncer

**Infrastructure:**
- `nginx-ingress`: Ingress controller for routing
- `metrics-server`: For HorizontalPodAutoscaler support

## Requirements

- Docker (for building images)
- Kind (for local Kubernetes cluster)
- kubectl
- kustomize (comes with kubectl 1.14+)

## Quick Start

1. **Create Kind Cluster** (if not already created):
   ```bash
   kind create cluster --name cloudbank --config infra/kind-3node.yaml
   ```
   
   *Note: If your cluster has a different name, replace `cloudbank` with your cluster name in all commands.*

2. **Install Nginx Ingress Controller**:
   ```bash
   kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
   kubectl wait --namespace ingress-nginx \
     --for=condition=ready pod \
     --selector=app.kubernetes.io/component=controller \
     --timeout=90s
   ```

3. **Install Metrics Server** (for HPA):
   ```bash
   kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
   kubectl patch -n kube-system deployment metrics-server --type=json \
     -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
   ```

4. **Build and Load Docker Images**:
   ```bash
   docker build -f backend/account/Containerfile -t account-service:latest backend/account
   docker build -f backend/validation/Containerfile -t validation-service:latest backend/validation
   docker build -f backend/ingestion/Containerfile -t transfer-service:latest backend/ingestion
   docker build -f frontend/Containerfile -t banking-frontend:latest frontend
   
   kind load docker-image account-service:latest --name cloudbank
   kind load docker-image validation-service:latest --name cloudbank
   kind load docker-image transfer-service:latest --name cloudbank
   kind load docker-image banking-frontend:latest --name cloudbank
   ```

5. **Configure Local DNS** (add to `/etc/hosts`):
   ```bash
   echo "127.0.0.1 bank.cloudbank.com headlamp.cloudbank.com" | sudo tee -a /etc/hosts
   ```

6. **Deploy Application** (Single Apply):
   ```bash
   kubectl apply -k kustomize/overlays/default
   ```

7. **Wait for Services to be Ready**:
   ```bash
   kubectl wait --for=condition=available deployment --all -n default --timeout=300s
   ```

8. **Access the Application**:
   - Frontend: http://bank.cloudbank.com/
   - Account API: http://bank.cloudbank.com/api/v1/accounts
   - Validation API: http://bank.cloudbank.com/api/validation/validate
   - Transfer API: http://bank.cloudbank.com/api/v1/transfers
   - Headlamp (Kubernetes UI): http://headlamp.cloudbank.com/
     - When Headlamp opens, it will prompt for authentication
     - Get the service account token:
       ```bash
       kubectl create token headlamp-admin -n default
       ```
     - Paste the token in the "ID token" field on the authentication screen
     - Click "Sign In" to connect to the cluster

## Project Structure

```
cloudbank-demo/
├── backend/
│   ├── account/          # Account service (Go)
│   └── validation/       # Validation service (Go)
├── frontend/             # React frontend
├── kustomize/            # Kustomize manifests
│   ├── base/            # Base resources
│   │   ├── services/    # Service deployments
│   │   ├── postgres/    # Database
│   │   └── ingress.yaml # Ingress configuration
│   └── overlays/
│       └── default/     # Default overlay
└── infra/               # Infrastructure configs
    └── k8s/             # Legacy k8s manifests (kept for reference)
```

## Components

| Component | Tech | Description |
|-----------|------|-------------|
| **Frontend** | React + Vite | Banking application UI |
| **Account Service** | Go | Account management API |
| **Validation Service** | Go | Transaction validation |
| **Database** | PostgreSQL + PgBouncer | Data persistence |
| **Ingress** | Nginx Ingress | HTTP routing |
| **Autoscaling** | HPA | Horizontal Pod Autoscaler |

## Development

### Building Images

```bash
# Account Service
docker build -f backend/account/Containerfile -t account-service:latest backend/account

# Validation Service
docker build -f backend/validation/Containerfile -t validation-service:latest backend/validation

# Frontend
docker build -f frontend/Containerfile -t banking-frontend:latest frontend
```

### Loading Images into Kind

```bash
   kind load docker-image account-service:latest --name cloudbank
   kind load docker-image validation-service:latest --name cloudbank
   kind load docker-image banking-frontend:latest --name cloudbank
```

### Updating Deployment

After building and loading images, restart deployments:

```bash
kubectl rollout restart deployment/account-service -n default
kubectl rollout restart deployment/validation-service -n default
kubectl rollout restart deployment/banking-frontend -n default
```

## HPA Load Testing

The demo includes Horizontal Pod Autoscaling (HPA) for all services. To test autoscaling:

### Build and Load Load Generator Image

```bash
docker build -f e2e/Containerfile -t load-generator:latest e2e
kind load docker-image load-generator:latest --name cloudbank
```

### Create Load Test Job

Create a load test job that targets the account and validation services:

```bash
kubectl apply -f - <<EOF
apiVersion: batch/v1
kind: Job
metadata:
  name: load-generator
  namespace: default
spec:
  template:
    spec:
      containers:
        - name: load-generator
          image: load-generator:latest
          imagePullPolicy: IfNotPresent
          env:
            - name: PYTHONUNBUFFERED
              value: "1"
            - name: ACCOUNT_SERVICE_URL
              value: "http://account-service:8081"
            - name: VALIDATION_SERVICE_URL
              value: "http://validation-service:8082"
            # Note: INGESTION_SERVICE_URL and FRONTEND_SERVICE_URL are optional
            # The script will skip ingestion/frontend calls if services are unavailable
      restartPolicy: Never
  backoffLimit: 0
EOF
```

**Note**: The load generator script (`e2e/load-generator.py`) includes code for ingestion and frontend services. Since these are not part of the simplified demo, those calls will fail, but the account and validation service load tests will still work to trigger HPA scaling.

### Monitor Load Test and HPA

Watch the load generator logs:
```bash
kubectl logs -f job/load-generator -n default
```

Monitor HPA scaling in real-time:
```bash
kubectl get hpa -w
```

Watch pods scaling:
```bash
kubectl get pods -w
```

### View Metrics

Check current CPU/memory usage:
```bash
kubectl top pods
kubectl top nodes
```

### Stop Load Test

Delete the job to stop the load:
```bash
kubectl delete job load-generator -n default
```

The HPA will automatically scale down pods as CPU usage decreases.

## Cleanup

```bash
# Delete load test job (if running)
kubectl delete job load-generator -n default

# Delete the cluster
kind delete cluster --name cloudbank
```
