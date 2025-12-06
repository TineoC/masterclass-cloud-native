#!/bin/bash
set -e

# Colors for output
GREEN='\033[0;32m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting CloudBank P2P Setup...${NC}"

# 1. Create Kind Cluster
if kind get clusters | grep -q "cloudbank-cluster"; then
    echo "Cluster 'cloudbank-cluster' already exists."
else
    echo "Creating Kind cluster..."
    cat <<EOF | kind create cluster --name cloudbank-cluster --config=-
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
  kubeadmConfigPatches:
  - | 
    kind: InitConfiguration
    nodeRegistration:
      kubeletExtraArgs:
        node-labels: "ingress-ready=true"
  extraPortMappings:
  - containerPort: 80
    hostPort: 80
    protocol: TCP
  - containerPort: 443
    hostPort: 443
    protocol: TCP
EOF
fi

# 2. Install Istio (using Helm)
echo -e "${GREEN}Installing Istio...${NC}"
helm repo add istio https://istio-release.storage.googleapis.com/charts
helm repo update
helm upgrade --install istio-base istio/base -n istio-system --create-namespace --wait
helm upgrade --install istiod istio/istiod -n istio-system --wait
helm upgrade --install istio-ingressgateway istio/gateway -n istio-system --wait

# 3. Install Kafka (Bitnami)
echo -e "${GREEN}Installing Kafka...${NC}"
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo update
helm upgrade --install my-cluster bitnami/kafka \
    --set listeners.client.protocol=PLAINTEXT \
    --set listeners.client.service.type=ClusterIP \
    --wait

# 4. Install Argo Workflows
echo -e "${GREEN}Installing Argo Workflows...${NC}"
kubectl create namespace argo --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -n argo -f https://github.com/argoproj/argo-workflows/releases/download/v3.5.2/install.yaml

# 5. Build Docker Images
echo -e "${GREEN}Building Docker Images...${NC}"
# Ingestion
echo "Building Ingestion Service..."
docker build -t transfer-ingestion:latest ./backend/ingestion
# Processor
echo "Building Processor Service..."
docker build -t transaction-processor:latest ./backend/processor
# Frontend
echo "Building Frontend..."
docker build -t banking-frontend:latest ./frontend

# 6. Load Images into Kind
echo -e "${GREEN}Loading Images into Kind...${NC}"
kind load docker-image transfer-ingestion:latest --name cloudbank-cluster
kind load docker-image transaction-processor:latest --name cloudbank-cluster
kind load docker-image banking-frontend:latest --name cloudbank-cluster

# 7. Apply K8s Manifests
echo -e "${GREEN}Deploying Applications...${NC}"
# Enable Istio injection
kubectl label namespace default istio-injection=enabled --overwrite

kubectl apply -f backend/ingestion/k8s.yaml
kubectl apply -f backend/processor/k8s.yaml
kubectl apply -f frontend/k8s.yaml
kubectl apply -f infra/k8s/istio-gateway.yaml

echo -e "${GREEN}Setup Complete!${NC}"
echo "Access the application at http://localhost"
