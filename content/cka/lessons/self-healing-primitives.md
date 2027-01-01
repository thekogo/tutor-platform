# Self-healing primitives: probes, DaemonSet, StatefulSet, Job, CronJob, PDB

## Probes

| Probe | On failure | Use for |
|---|---|---|
| `startupProbe` | container restarted; **other probes are disabled until it succeeds** | slow-starting apps |
| `livenessProbe` | container restarted | deadlocks, hung processes |
| `readinessProbe` | Pod removed from Service endpoints (no restart) | not ready to take traffic |

Handlers: `httpGet` (path, port), `tcpSocket` (port), `exec` (command), `grpc` (port).
Timing fields: `initialDelaySeconds` (0), `periodSeconds` (10), `timeoutSeconds` (1), `failureThreshold` (3), `successThreshold` (1).

```yaml
containers:
  - name: web
    image: nginx
    startupProbe:   {httpGet: {path: /, port: 80}, failureThreshold: 30, periodSeconds: 2}
    livenessProbe:  {httpGet: {path: /, port: 80}, periodSeconds: 10}
    readinessProbe: {exec: {command: ['test', '-f', '/usr/share/nginx/html/index.html']}, periodSeconds: 5}
```

Let the probes fail one by one, then liveness and readiness together:

{{visualization: probe-outcomes}}

## Controllers: pick by need

| Controller | Guarantees | Notes |
|---|---|---|
| **Deployment** | N interchangeable replicas | stateless apps |
| **StatefulSet** | stable names `web-0, web-1`, stable DNS, **one PVC per Pod** (`volumeClaimTemplates`), ordered start/stop | needs a **headless Service** (`clusterIP: None`) named in `serviceName` |
| **DaemonSet** | one Pod per (matching) node | node agents: CNI, kube-proxy, log collectors. Needs tolerations to run on tainted control-plane nodes. |
| **Job** | run to completion | `completions`, `parallelism`, `backoffLimit` (default 6), `activeDeadlineSeconds`, `ttlSecondsAfterFinished`; `restartPolicy` must be `Never` or `OnFailure` |
| **CronJob** | Jobs on a schedule | `schedule`, `concurrencyPolicy` (Allow/Forbid/Replace), `successfulJobsHistoryLimit` (3), `failedJobsHistoryLimit` (1), `suspend`, `timeZone` |

```bash
# There is no `kubectl create daemonset`: generate a Deployment and edit it
k create deploy agent --image=busybox $do -- sh -c 'sleep infinity' > ds.yaml
# change kind: DaemonSet; delete replicas, strategy and status
k create job hello --image=busybox -- echo hi
k create cronjob tick --image=busybox --schedule="*/1 * * * *" -- date
k create job manual-run --from=cronjob/tick       # trigger a CronJob now
```

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata: {name: db}
spec:
  serviceName: db               # headless Service: kubectl create svc clusterip db --clusterip=None --tcp=5432
  replicas: 3
  selector: {matchLabels: {app: db}}
  template:
    metadata: {labels: {app: db}}
    spec:
      containers:
        - name: pg
          image: postgres:17
          env: [{name: POSTGRES_PASSWORD, value: x}]
          volumeMounts: [{name: data, mountPath: /var/lib/postgresql/data}]
  volumeClaimTemplates:
    - metadata: {name: data}
      spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}}
```

**PodDisruptionBudget** (`policy/v1`) limits *voluntary* disruptions (drain, eviction): `minAvailable` or `maxUnavailable` plus a `selector`. `kubectl drain` waits or fails while a PDB would be violated.

```bash
k create pdb web-pdb --selector=app=web --min-available=2
```

## Lab
1. Deploy nginx with a readiness probe on `/ready` (which returns 404). Check `READY 0/1` and that `k get endpointslices -l kubernetes.io/service-name=<svc>` lists no ready endpoints. Create the file (`k exec -- sh -c 'echo ok > /usr/share/nginx/html/ready'`) and watch it become ready.
2. Add a liveness probe that `exec`s `cat /tmp/healthy`, with a container command that creates the file and deletes it after 30 s. Watch RESTARTS increase.
3. Build a DaemonSet from a Deployment skeleton. Check that it does not run on the control plane, then add a toleration for `node-role.kubernetes.io/control-plane:NoSchedule`.
4. Create the StatefulSet above. Delete `db-1` and confirm it comes back with the same name and the same PVC.
5. Create a Job with `completions: 5, parallelism: 2` and watch the Pods.
6. Create a PDB `min-available=3` for a 3-replica Deployment and try `k drain` on a node hosting one of its Pods (lab B, or a kind worker).

## Pitfalls
- A liveness probe that is too aggressive restarts a healthy but slow app. Use a startupProbe instead of a large initialDelaySeconds.
- Readiness failures never restart the container. If the app "never gets traffic", look at readiness.
- Deleting a StatefulSet does **not** delete its PVCs.
