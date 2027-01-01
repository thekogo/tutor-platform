# Services and endpoints

## Key ideas

| Type | Reachable from | Notes |
|---|---|---|
| **ClusterIP** (default) | inside the cluster | virtual IP from the Service CIDR |
| **NodePort** | `<anyNodeIP>:<nodePort>` (30000–32767) + ClusterIP | `externalTrafficPolicy: Local` keeps the client IP but only routes to Pods on the receiving node |
| **LoadBalancer** | external LB IP + NodePort + ClusterIP | needs a cloud controller or MetalLB/cloud-provider-kind; otherwise EXTERNAL-IP stays `<pending>` |
| **ExternalName** | DNS CNAME to an external name | no proxying, no selector |
| **Headless** (`clusterIP: None`) | DNS returns the Pod IPs directly | used by StatefulSets |

- **Ports**: `port` (on the Service) → `targetPort` (on the container; number or **named port**) and `nodePort` (on every node).
- **Endpoints**: the Service controller writes **EndpointSlices** listing the IPs of Pods that match the `selector` **and are Ready**. A Service with no selector has no automatic endpoints; you can create the EndpointSlice by hand to point at external IPs. The old `Endpoints` API still exists but is deprecated (since v1.33) in favour of EndpointSlices.
- **kube-proxy** turns Services into iptables, IPVS or nftables rules on every node (`k -n kube-system get cm kube-proxy -o yaml | grep mode`).
- `sessionAffinity: ClientIP` makes a client stick to one Pod.

Break the Service in three ways. Which one still has endpoints?

{{visualization: service-path}}

```bash
k expose deploy web --port=80 --target-port=8080                       # ClusterIP
k expose deploy web --name=web-np --port=80 --target-port=8080 --type=NodePort
k create svc nodeport web-np2 --tcp=80:8080 --node-port=30080          # selector = app=web-np2; fix it if needed!
k create svc clusterip db --clusterip=None --tcp=5432                   # headless
k create svc externalname ext --external-name=example.com
k get svc,endpointslices -o wide
k get endpointslices -l kubernetes.io/service-name=web
k describe svc web                                                      # Endpoints: line
```

```yaml
apiVersion: v1
kind: Service
metadata: {name: web}
spec:
  type: NodePort
  selector: {app: web}
  ports:
    - name: http
      port: 80
      targetPort: http          # named containerPort in the Pod spec
      nodePort: 30080
```

## Lab
1. Create Deployment `web` (nginx, 3 replicas). Expose it as ClusterIP on port 80 and curl it from a temp Pod several times.
2. Create a NodePort 30080 Service. On kind with the port mapping from lab setup, `curl localhost:30080` from your host.
3. Break the selector (`k edit svc web` → `app: wrong`). Check the empty EndpointSlice and the failing curl. Fix it.
4. Use a wrong `targetPort` (8080 for nginx). curl says "connection refused", and with kube-proxy it said the same in step 3. The difference is that the endpoints exist now, so always look at them.
5. Create a selector-less Service plus a manual EndpointSlice pointing at an IP outside the cluster.
6. Create a headless Service and run `nslookup` from busybox to see one A record per Pod.

## Pitfalls
- `k create svc` sets the selector to `app=<service-name>`. Prefer `k expose`, which copies the Deployment's selector.
- Endpoints present + connection refused → wrong `targetPort`. No endpoints → selector mismatch or Pods not Ready.
