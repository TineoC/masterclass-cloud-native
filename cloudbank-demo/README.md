# CloudBank P2P Demo

This is a demonstration of an Event-Driven Architecture for a banking application using Go, React, Kafka, Istio, and Kubernetes.

## Architecture

1.  **Frontend**: React + Vite application.
2.  **Gateway**: Istio Ingress Gateway routing traffic.
3.  **Ingestion Service**: Go microservice that validates requests and publishes to Kafka.
4.  **Message Broker**: Kafka (Bitnami).
5.  **Processor Service**: Go microservice that consumes from Kafka and simulates transaction processing.

## Prerequisites

- Docker
- Kind (`brew install kind`)
- Kubectl (`brew install kubectl`)
- Helm (`brew install helm`)

## Quick Start (Local)

1.  Navigate to the project directory:
    ```bash
    cd cloudbank-demo
    ```

2.  Run the setup script:
    ```bash
    ./infra/setup-local.sh
    ```
    This script will:
    - Create a Kind cluster.
    - Install Istio, Kafka, and Argo Workflows.
    - Build Docker images locally.
    - Load images into the Kind cluster.
    - Deploy all services.

3.  Access the application:
    - Open [http://localhost](http://localhost) in your browser.
    - You should see the CloudBank P2P interface.
    - Send a transfer. You should see "Transfer Queued!".

4.  Verify the event flow:
    - Check the logs of the processor service:
    ```bash
    kubectl logs -l app=transaction-processor -f
    ```
    - You should see messages like: `PROCESSING TRANSACTION: Moving 50.00 USD from acc_123_bob to acc_456_alice`

## CI/CD

- **GitHub Actions**: A workflow is defined in `.github/workflows/build-and-publish.yaml` to build and push images to GHCR on push to main.
- **Argo Workflows**: An example workflow to build images inside the cluster is in `infra/argo/build-workflow.yaml`.

## Troubleshooting

- If the frontend doesn't load, check the Istio Gateway status:
  ```bash
  kubectl get pods -n istio-system
  ```
- If transfers aren't processing, check Kafka:
  ```bash
  kubectl get pods -l app.kubernetes.io/name=kafka
  ```
