# Scheduling and placement

## Key ideas

| Mechanism | Field | Effect |
|---|---|---|
| **nodeName** | `spec.nodeName` | Skips the scheduler completely; kubelet on that node runs it. Ignores taints for NoSchedule. |
| **nodeSelector** | `spec.nodeSelector: {disk: ssd}` | Node must have all these labels (hard). |
| **Node affinity** | `affinity.nodeAffinity` | `requiredDuringSchedulingIgnoredDuringExecution` (hard) or `preferred…` (soft, `weight` 1–100). Operators: In, NotIn, Exists, DoesNotExist, Gt, Lt. |
| **Pod affinity / anti-affinity** | `affinity.podAffinity / podAntiAffinity` | Place near or away from Pods with given labels, within a `topologyKey` (`kubernetes.io/hostname` = same node; `topology.kubernetes.io/zone` = same zone). |
| **Taints** (on nodes) + **tolerations** (on Pods) | `k taint node`, `spec.tolerations` | A taint repels Pods that don't tolerate it. Effects: `NoSchedule`, `PreferNoSchedule`, `NoExecute` (also evicts running Pods; `tolerationSeconds`). A toleration **allows** but does not **attract**; combine with affinity or nodeSelector to pin. |
| **Topology spread** | `topologySpreadConstraints` | `maxSkew`, `topologyKey`, `whenUnsatisfiable: DoNotSchedule/ScheduleAnyway`, `labelSelector`. Spreads replicas evenly. |
| **PriorityClass** | `priorityClassName` | Higher priority Pods are scheduled first and can **preempt** (evict) lower ones. |
| **cordon** | `k cordon node` | Marks node unschedulable (`node.kubernetes.io/unschedulable` taint); existing Pods stay. |

Try to get the Pod onto `w2` with only a toleration, then with only a nodeSelector, then with both:

{{visualization: scheduler-placement}}

Control plane nodes on kubeadm carry `node-role.kubernetes.io/control-plane:NoSchedule`.

```yaml
spec:
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:                 # terms are ORed
          - matchExpressions:              # expressions inside a term are ANDed
              - {key: disk, operator: In, values: [ssd]}
      preferredDuringSchedulingIgnoredDuringExecution:
        - weight: 80
          preference:
            matchExpressions: [{key: zone, operator: In, values: [a]}]
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        - labelSelector: {matchLabels: {app: web}}
          topologyKey: kubernetes.io/hostname      # at most one web Pod per node
  tolerations:
    - {key: dedicated, operator: Equal, value: gpu, effect: NoSchedule}
    - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}
  topologySpreadConstraints:
    - maxSkew: 1
      topologyKey: kubernetes.io/hostname
      whenUnsatisfiable: DoNotSchedule
      labelSelector: {matchLabels: {app: web}}
```

```bash
k label node w1 disk=ssd
k taint node w2 dedicated=gpu:NoSchedule
k taint node w2 dedicated=gpu:NoSchedule-        # remove
k describe node w2 | grep -i taint
k get pods -o wide                               # NODE column
k create priorityclass critical --value=100000
```

## Lab
1. Label `cka-worker` with `disk=ssd`. Create a Deployment with required node affinity for `disk=ssd` and 3 replicas. Confirm all Pods land on that worker.
2. Taint `cka-worker2` with `dedicated=gpu:NoSchedule`. Create a Pod with the toleration only and see that it may still land elsewhere. Add a nodeSelector or affinity to pin it.
3. Apply `NoExecute` to a node running Pods without a matching toleration and watch them get evicted.
4. Create a 3-replica Deployment with required pod anti-affinity on hostname, on a cluster with 2 workers (no control-plane toleration). One Pod stays Pending; read the event.
5. Schedule a Pod on the control plane with a toleration + `nodeSelector: {node-role.kubernetes.io/control-plane: ""}`.

## Pitfalls
- A toleration alone does not put a Pod on the tainted node.
- `IgnoredDuringExecution`: changing a node's labels later does not evict Pods already running there.
- nodeSelector expects the label to exist with that exact value. Check with `k get nodes --show-labels`.
