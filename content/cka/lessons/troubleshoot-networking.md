# Troubleshoot services and networking

## Method: work outward, one hop at a time

```text
client Pod
  │ 1. DNS: nslookup svc            → fails? CoreDNS (7.6-a)
  ▼
Service ClusterIP:port
  │ 2. endpoints exist?             → none? selector / readiness (7.6-b)
  ▼
Pod IP:targetPort
  │ 3. curl Pod IP directly         → fails? app / port / NetworkPolicy (7.6-c)
  ▼
container listening?               → k exec -- netstat -tlnp / ss -tlnp
```

Set the switches to what you see, and read where the fault is:

{{visualization: network-troubleshooting}}

```bash
# 1. DNS
k run t --image=busybox:1.36 --rm -it --restart=Never -- nslookup web.prod
k -n kube-system get pods -l k8s-app=kube-dns ; k -n kube-system logs -l k8s-app=kube-dns
k -n kube-system get endpointslices -l kubernetes.io/service-name=kube-dns

# 2. Service → endpoints
k get svc web -n prod -o wide                         # SELECTOR column
k get pods -n prod -l app=web --show-labels           # do labels match? READY?
k get endpointslices -n prod -l kubernetes.io/service-name=web
k describe svc web -n prod                            # TargetPort vs the container's port

# 3. direct to the Pod
k get pod -n prod -l app=web -o wide                  # Pod IP
k run t -n prod --image=busybox:1.36 --rm -it --restart=Never -- wget -qO- -T2 <podIP>:<port>
k get netpol -n prod ; k describe netpol -n prod

# 4. node level
k -n kube-system get ds kube-proxy ; k -n kube-system logs ds/kube-proxy
k get pods -A -o wide | grep -Ei 'calico|cilium|flannel'
```

| Symptom | Likely cause |
|---|---|
| `nslookup` times out for every name | CoreDNS down or broken Corefile; egress NetworkPolicy blocks 53; kube-dns Service has no endpoints |
| Name resolves, connection to Service IP hangs | NetworkPolicy; kube-proxy broken; CNI |
| Connection refused | no endpoints (kube-proxy refuses at once; some CNIs that replace it drop instead, which looks like a hang); wrong targetPort; the app listens on another port or on 127.0.0.1 only. `k get endpointslices` tells them apart |
| Works by Pod IP, not by Service IP | kube-proxy (DaemonSet down, wrong mode or config) |
| Works on the same node, not across nodes | CNI (overlay or routing between nodes, a CNI Pod down on one node) |
| NodePort works on one node only | `externalTrafficPolicy: Local` with Pods on a single node; firewall |
| Ingress/Gateway 404 | host/path mismatch, wrong class, route not attached (check status conditions) |
| Ingress/Gateway 503 | backend Service has no endpoints, or the port is wrong |

## Lab: networking break-and-fix
1. Deploy `web` (nginx) + Service in `prod`. Break each, then fix:
   - Service selector `app: webb`
   - Service `targetPort: 8080`
   - a readiness probe that always fails
   - default-deny ingress NetworkPolicy
   - scale CoreDNS to 0
   - delete the kube-proxy DaemonSet Pods with a bad config (edit the `kube-proxy` ConfigMap `mode` to `"foo"`, then `rollout restart ds/kube-proxy`)
2. For each, write the symptom you saw at steps 1–3 of the method.
