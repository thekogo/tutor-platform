# Requests/limits, LimitRange and ResourceQuota

## Key ideas
- **requests**: what the scheduler reserves. A Pod fits on a node only if the sum of requests fits the node's *allocatable*.
- **limits**: the runtime cap. CPU over the limit is **throttled**. Memory over the limit is **OOMKilled** (exit code 137, reason `OOMKilled`).
- If you set only limits, requests default to the limits.
- **QoS class** (shown in `k describe pod`), which decides eviction order under node pressure:
  - **Guaranteed**: every container has CPU and memory requests equal to limits.
  - **Burstable**: at least one request or limit is set, but not Guaranteed.
  - **BestEffort**: nothing is set. Evicted first.
- **LimitRange** (per namespace): `default` (default limits), `defaultRequest`, `min`, `max`, `maxLimitRequestRatio`, per container or Pod. Applied **at admission to new Pods only**.
- **ResourceQuota** (per namespace): caps totals such as `pods`, `requests.cpu`, `limits.memory`, `persistentvolumeclaims`, `services.nodeports`, `count/deployments.apps`. When a quota covers `requests.cpu`, every new Pod **must** set a CPU request (or get one from a LimitRange), or it is rejected.
- CPU units: `1` = 1 vCPU = `1000m`. Memory: `Mi`/`Gi` (binary) vs `M`/`G` (decimal).

Let the app use all its CPU, then let it leak memory. Why do the two end differently?

{{visualization: requests-limits}}

```yaml
apiVersion: v1
kind: LimitRange
metadata: {name: defaults, namespace: dev}
spec:
  limits:
    - type: Container
      defaultRequest: {cpu: 100m, memory: 128Mi}
      default:        {cpu: 500m, memory: 256Mi}
      max:            {cpu: "1",  memory: 1Gi}
---
apiVersion: v1
kind: ResourceQuota
metadata: {name: q, namespace: dev}
spec:
  hard: {pods: "10", requests.cpu: "2", requests.memory: 2Gi, limits.memory: 4Gi}
```

```bash
k create quota q --hard=pods=10,requests.cpu=2,requests.memory=2Gi -n dev
k describe quota q -n dev            # Used vs Hard
k describe limitrange defaults -n dev
k describe node w1 | sed -n '/Allocated resources/,/Events/p'
k get pod x -o jsonpath='{.status.qosClass}'
```

## Lab
1. In `dev`, create the LimitRange, then a Pod with no resources. Inspect its spec: the defaults were injected.
2. Create the quota with `pods: 2`, then a Deployment with 4 replicas. Read the ReplicaSet events (`k describe rs`): "exceeded quota".
3. Run a Pod with `limits.memory: 50Mi` and command `sh -c 'dd if=/dev/zero of=/dev/shm/x bs=1M count=100; sleep 3600'`, or use `polinux/stress`. Observe `OOMKilled`.
4. Create a Pod requesting more CPU than any node has. Read the scheduler event: `0/3 nodes are available: 3 Insufficient cpu`.
5. Create one Pod of each QoS class and verify with jsonpath.

## Pitfalls
- A quota error appears on the **ReplicaSet**, not on the Deployment or a Pod. Look at `k describe rs` or `k get events`.
- A LimitRange `max` that is lower than an existing Pod's limit does not evict it. It only blocks new Pods.
