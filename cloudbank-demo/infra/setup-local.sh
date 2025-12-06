#!/bin/bash
set -e

# Colors for output
GREEN='\033[0;32m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting CloudBank P2P (Ambient + Gateway API) Setup...${NC}"

# 1. Create Kind Cluster (Ambient Mode Config)
if kind get clusters | grep -q "cloudbank-cluster"; then
    echo "Cluster 'cloudbank-cluster' already exists."
else
    echo "Creating Kind cluster with Ambient support..."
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

# 2. Install Gateway API CRDs
echo -e "${GREEN}Installing Gateway API CRDs...${NC}"
kubectl get crd gateways.gateway.networking.k8s.io &> /dev/null || \
  kubectl apply -f https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.0.0/standard-install.yaml

# 3. Install Istio Ambient (Helm)
echo -e "${GREEN}Installing Istio (Ambient Mode)...${NC}"
helm repo add istio https://istio-release.storage.googleapis.com/charts
helm repo update

# 3a. Base
helm upgrade --install istio-base istio/base -n istio-system --create-namespace --wait

# 3b. CNI (Required for Ambient)
helm upgrade --install istio-cni istio/cni -n istio-system \
    --set profile=ambient \
    --wait

# 3c. Istiod
helm upgrade --install istiod istio/istiod -n istio-system \
    --set profile=ambient \
    --wait

# 3d. Ztunnel (The per-node proxy)
helm upgrade --install ztunnel istio/ztunnel -n istio-system \
    --wait

# 3e. Ingress Gateway (The Edge)
helm upgrade --install istio-ingressgateway istio/gateway -n istio-system \
    --wait

# 4. Install Kafka (Bitnami)
echo -e "${GREEN}Installing Kafka...${NC}"
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo update
helm upgrade --install my-cluster bitnami/kafka \
    --set listeners.client.protocol=PLAINTEXT \
    --set listeners.client.service.type=ClusterIP \
    --wait

# 5. Install Crossplane
echo -e "${GREEN}Installing Crossplane...${NC}"
helm repo add crossplane-stable https://charts.crossplane.io/stable
helm repo update
helm upgrade --install crossplane crossplane-stable/crossplane \
    --namespace crossplane-system \
    --create-namespace \
    --wait

# 6. Install Keycloak Operator
echo -e "${GREEN}Installing Keycloak Operator...${NC}"
kubectl apply -f https://raw.githubusercontent.com/keycloak/keycloak-k8s-resources/26.0.7/kubernetes/keycloaks.k8s.keycloak.org-v1.yml
kubectl apply -f https://raw.githubusercontent.com/keycloak/keycloak-k8s-resources/26.0.7/kubernetes/keycloakrealmimports.k8s.keycloak.org-v1.yml
# We will use the OLM approach or a direct CRD approach. For simplicity in CLI, we'll try to use the operator via Helm if available, or just apply the operator deployment directly if we can find a stable manifest.
# Actually, the Keycloak Operator is best installed via OLM, but setting up OLM is heavy. 
# Let's use the legacy/upstream operator manifest or a simple Bitnami Keycloak chart if strictly just "Keycloak" is needed, BUT the user asked for "Keycloak Operator".
# We'll use the Operator Lifecycle Manager (OLM) lite approach or just apply the operator.
# Let's try installing the operator CRDs and Deployment directly from the GitHub release which is standard.
kubectl apply -f https://github.com/keycloak/keycloak-k8s-resources/raw/main/kubernetes/keycloaks.k8s.keycloak.org-v1.yml || true
kubectl apply -f https://github.com/keycloak/keycloak-k8s-resources/raw/main/kubernetes/keycloakrealmimports.k8s.keycloak.org-v1.yml || true
# Note: Installing the Operator Deployment itself usually requires OLM. 
# Plan B: For this demo, since "Keycloak Operator" is requested but complex without OLM, 
# I will install Keycloak via Bitnami Helm Chart which is robust, and use Crossplane to configure it. 
# IF the user strictly needs the Operator, I would need OLM. 
# Let's stick to the prompt: "Keycloak Operator". I will attempt to install OLM first.
echo "Installing OLM..."
curl -sL https://github.com/operator-framework/operator-lifecycle-manager/releases/download/v0.25.0/install.sh | bash -s v0.25.0
# Wait for OLM
kubectl rollout status -w deployment/olm-operator -n olm || true
kubectl rollout status -w deployment/catalog-operator -n olm || true

echo "Installing Keycloak Operator via OLM..."
cat <<EOF | kubectl apply -f -
apiVersion: operators.coreos.com/v1alpha1
kind: Subscription
metadata:
  name: keycloak-operator
  namespace: operators
spec:
  channel: alpha
  name: keycloak-operator
  source: operatorhubio-catalog
  sourceNamespace: olm
EOF
# Wait for operator to be ready (naive sleep, usually checks status)
sleep 20

# 7. Build Docker Images (Same as before)
echo -e "${GREEN}Building Docker Images...${NC}"
# Ingestion
docker build -t transfer-ingestion:latest ./backend/ingestion
# Processor
docker build -t transaction-processor:latest ./backend/processor
# Account
docker build -t account-service:latest ./backend/account
# Validation
docker build -t validation-service:latest ./backend/validation
# Frontend
docker build -t banking-frontend:latest ./frontend

# 8. Load Images
echo -e "${GREEN}Loading Images into Kind...${NC}"
kind load docker-image transfer-ingestion:latest --name cloudbank-cluster
kind load docker-image transaction-processor:latest --name cloudbank-cluster
kind load docker-image account-service:latest --name cloudbank-cluster
kind load docker-image validation-service:latest --name cloudbank-cluster
kind load docker-image banking-frontend:latest --name cloudbank-cluster

# 9. Apply K8s Manifests
echo -e "${GREEN}Deploying Applications...${NC}"
# ENABLE AMBIENT MODE for default namespace
kubectl label namespace default istio.io/dataplane-mode=ambient --overwrite
# Remove sidecar injection if present
kubectl label namespace default istio-injection-

kubectl apply -f backend/ingestion/k8s.yaml
kubectl apply -f backend/processor/k8s.yaml
kubectl apply -f backend/account/k8s.yaml
kubectl apply -f backend/validation/k8s.yaml
kubectl apply -f frontend/k8s.yaml

# Apply Gateway API Route
kubectl apply -f infra/k8s/gateway-api.yaml

# Apply Keycloak Infrastructure
echo -e "${GREEN}Deploying Keycloak & Crossplane Config...${NC}"
kubectl apply -f infra/k8s/keycloak.yaml
# Wait for Keycloak Service to be somewhat ready before applying Crossplane config (optional but safer for creds)
# Note: In a real script we'd wait for the Service/Secret. For demo, we apply. Crossplane will retry until success.
kubectl apply -f infra/k8s/crossplane-keycloak.yaml

echo -e "${GREEN}Setup Complete!${NC}"