# Workload autoscaling

## Key ideas
- **HorizontalPodAutoscaler** (`autoscaling/v2`) changes `replicas` of a Deployment/StatefulSet/ReplicaSet based on metrics.
  - Needs **metrics-server** for CPU and memory, and **requests** on the target containers (utilization = usage ÷ request).
  - Formula: `desired = ceil(current × currentMetric / targetMetric)`.
  - `behavior.scaleDown.stabilizationWindowSeconds` defaults to 300 s, which is why scale-down is slow.
- **VerticalPodAutoscaler**: not built in (separate add-on). It recommends or sets requests.
- **In-place Pod resize** (stable in recent versions): change a running container's CPU/memory without recreating the Pod, through the `resize` subresource; `resizePolicy` controls whether a restart is needed.
- Manual scaling is also "workload scaling": `k scale`.

Move the slider and work out the answer before you look:

{{visualization: hpa-formula}}

```bash
k create deploy php --image=registry.k8s.io/hpa-example --port=80
k set resources deploy/php --requests=cpu=200m
k expose deploy php --port=80
k autoscale deploy php --min=1 --max=10 --cpu-percent=50
#   newer kubectl versions also accept --cpu=50% and may print a deprecation note for --cpu-percent; check `k autoscale -h`
k get hpa -w
# generate load:
k run load --image=busybox --restart=Never -- sh -c 'while true; do wget -qO- http://php; done'
# in-place resize (if enabled):
k patch pod mypod --subresource resize -p '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"300m"}}}]}}'
```

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: {name: php}
spec:
  scaleTargetRef: {apiVersion: apps/v1, kind: Deployment, name: php}
  minReplicas: 1
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: {type: Utilization, averageUtilization: 50}
    - type: Resource
      resource:
        name: memory
        target: {type: AverageValue, averageValue: 200Mi}
  behavior:
    scaleDown: {stabilizationWindowSeconds: 60}
```

## Lab
1. Do the php-apache walkthrough above. Watch `TARGETS` go from `<unknown>` to a percentage, then the replicas increase.
2. Delete the load Pod and time how long scale-down takes. Then set `stabilizationWindowSeconds: 30` and repeat.
3. Remove the CPU request from the Deployment and run `k describe hpa`: "failed to get cpu utilization: missing request for cpu".
4. Write the HPA in YAML (from the docs page "HorizontalPodAutoscaler Walkthrough") with both a CPU and a memory metric.

## Pitfalls
- `TARGETS <unknown>`: metrics-server is missing or not ready, or the containers have no requests.
- The HPA fights a manual `k scale`: it wins at the next sync.
