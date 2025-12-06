# CloudBank P2P Demo (Ambient + Gateway API)

A microservices demo running on **Istio Ambient Mesh**, configured with **Kubernetes Gateway API**, and secured by **Keycloak** (managed by Crossplane).

## Architecture

*   **Service Mesh**: Istio Ambient (No sidecars! Uses `ztunnel` per node).
*   **Ingress**: Kubernetes Gateway API (`Gateway` + `HTTPRoute`).
*   **Identity**: Keycloak (deployed via Operator, configured via Crossplane).
*   **Messaging**: Kafka.
*   **Services**: Frontend (React), Ingestion (Go), Processor (Go), Account (Go), Validation (Go).

## Requirements
*   Docker
*   Kind
*   Helm
*   Kubectl

## Quick Start

1.  **Setup**:
    ```bash
    ./infra/setup-local.sh
    ```
    *Note: This setup installs OLM, Keycloak Operator, and Crossplane. It may take a few minutes.*

2.  **Verify Ambient Mode**:
    Check that your pods do **not** have sidecars (1/1 containers), but are part of the mesh.
    ```bash
    kubectl get pods -n default
    ```
    Verify `ztunnel` is running in `istio-system`.
    ```bash
    kubectl get pods -n istio-system -l app=ztunnel
    ```

3.  **mTLS Verification**:
    Since we are in Ambient mode, mTLS is handled by ztunnel. You can verify traffic is encrypted by checking ztunnel logs or using `istioctl`.
    ```bash
    # Check ztunnel logs for connection info
    kubectl logs -n istio-system -l app=ztunnel | grep "connection"
    ```

4.  **Keycloak & Crossplane**:
    *   Keycloak is running in `default`.
    *   Crossplane has provisioned a `Realm` (cloudbank) and `Client` (cloudbank-web).
    *   Check status:
        ```bash
        kubectl get realm,client
        ```

5.  **Access App**:
    *   http://localhost (Frontend)
    *   http://localhost/api/v1/transfers (Backend)

## Components

| Component | Tech | Description |
|-----------|------|-------------|
| **Mesh** | Istio Ambient | Sidecar-less mTLS and observability. |
| **API Gateway** | K8s Gateway API | Modern standard for routing. |
| **Auth Provider** | Keycloak | OIDC/OAuth2 server. |
| **IaC** | Crossplane | Manages Keycloak resources via K8s CRDs. |