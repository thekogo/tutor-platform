# Pods, init containers and sidecars

## Key ideas
- A Pod is one or more containers that share a **network namespace** (same IP, talk over `localhost`), can share **volumes**, and are scheduled together.
- **Init containers** (`spec.initContainers`) run **one at a time, in order, each to completion**, before any app container starts. If one fails, kubelet retries it (per `restartPolicy`). Use them for "wait for DB", "download config", "fix permissions".
- **Native sidecars** (stable since v1.33): an init container with `restartPolicy: Always`. It starts before the app containers, keeps running alongside them, is restarted if it dies, and is stopped **after** the app containers. It does not block Job completion. Use for log shippers, proxies.
- Classic sidecar = just a second entry in `containers`; works, but has no ordering guarantees.
- Pod `restartPolicy`: `Always` (default, required for Deployments), `OnFailure`, `Never` (Jobs use one of the last two).
- Container `command` overrides the image ENTRYPOINT; `args` overrides CMD.

The three ways next to each other:

{{visualization: sidecar-kinds}}

```yaml
apiVersion: v1
kind: Pod
metadata: {name: app, labels: {app: demo}}
spec:
  volumes:
    - name: logs
      emptyDir: {}
  initContainers:
    - name: wait-db
      image: busybox:1.36
      command: ['sh', '-c', 'until nslookup db.default.svc.cluster.local; do sleep 2; done']
    - name: log-shipper              # native sidecar
      image: busybox:1.36
      restartPolicy: Always
      command: ['sh', '-c', 'tail -F /var/log/app/app.log']
      volumeMounts: [{name: logs, mountPath: /var/log/app}]
  containers:
    - name: app
      image: busybox:1.36
      command: ['sh', '-c', 'while true; do date >> /var/log/app/app.log; sleep 5; done']
      volumeMounts: [{name: logs, mountPath: /var/log/app}]
```

## Commands

```bash
k get pod app                          # Init:0/2 → PodInitializing → Running (READY 2/2 counts the sidecar)
k logs app -c wait-db
k logs app -c log-shipper -f
k exec -it app -c app -- sh
k describe pod app | sed -n '/Init Containers/,/Containers:/p'
```

## Lab
1. Apply the Pod above **without** a `db` Service. Observe `Init:0/2`. Read the `wait-db` logs.
2. `k create svc clusterip db --tcp=5432` and watch the Pod move to `Running`.
3. Confirm the sidecar prints the app's log lines: `k logs app -c log-shipper`.
4. Kill the sidecar process (`k exec app -c log-shipper -- kill 1`) and check its RESTARTS count.
5. Make a two-container Pod where container `b` runs `wget -qO- localhost:80` against an nginx container `a`. Confirm they share the network.

## Pitfalls
- Exam tasks often say "add a sidecar container named X that does Y". Read whether they want a plain extra container or `restartPolicy: Always` in initContainers. If the wording is "sidecar" with no detail, either form is usually accepted, but match the container name exactly.
- `k logs pod` on a multi-container Pod without `-c` errors or uses the default container. Always pass `-c`.
