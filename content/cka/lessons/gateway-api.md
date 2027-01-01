## Key ideas
Gateway API (`gateway.networking.k8s.io/v1`) is the successor to Ingress. It is role-oriented, more expressive, and installed as **CRDs** plus a controller (Envoy Gateway, NGINX Gateway Fabric, Istio, Cilium, Traefik, cloud providers…).

| Resource | Owner | Purpose |
|---|---|---|
| **GatewayClass** (cluster-scoped) | infra provider | names the controller that does the work (`controllerName`) |
| **Gateway** | cluster operator | an actual load balancer: `gatewayClassName`, `listeners` (name, protocol HTTP/HTTPS/TLS/TCP/UDP, port, hostname, `tls.certificateRefs`, `allowedRoutes`) |
| **HTTPRoute** (also GRPCRoute, TLSRoute…) | app team | `parentRefs` (which Gateway/listener), `hostnames`, `rules[]` with `matches` (path, headers, query, method), `filters` (RequestHeaderModifier, RequestRedirect, URLRewrite, RequestMirror), `backendRefs` (Service + port, **weight** for traffic splitting) |
| **ReferenceGrant** | target namespace owner | allows a route to reference a Service (or a Gateway to reference a Secret) in **another** namespace |

A GatewayClass is like a model in a load balancer catalogue, not a load balancer itself. Nothing happens until a controller is installed that handles the class. Change the class to see what ends up receiving the traffic:

{{visualization: gateway-class}}

## How a request finds its Pod

The listener is chosen first (port and hostname), then the HTTPRoute (hostname), then the rule. When several rules match, the most specific one wins, compared in this order:

1. an `Exact` path
2. the longest `PathPrefix`
3. a method match
4. the most header matches
5. the most query parameter matches

Path length comes before headers, so `/cart` beats `/` plus a header. The order of the rules in the YAML only breaks a complete tie.

{{visualization: gateway-api-routing}}

Things to try:
- Send `/cart` with the canary header, then `/` with the canary header. Why do they go to different places?
- Set the weight of `web-v2` to 50% and send 100 requests.
- Turn on each "Break it" switch and find a path that fails. Each one gives a different status code.

{{visualization: gateway-api-manifests}}

## When a route does not work

| You get | Likely cause | Look at |
|---|---|---|
| 404 | no rule or hostname matches, or the route did not attach | route `Accepted` (`NotAllowedByListeners`, `NoMatchingListenerHostname`) |
| 500 | the backend reference is invalid | route `ResolvedRefs` (`BackendNotFound`, `RefNotPermitted`) |
| 503 | the Service has no ready Pods | `k get endpointslices`, readiness probes |
| no address | the Gateway is not ready | Gateway `Accepted`, `Programmed`; a LoadBalancer implementation |

Status matters: a Gateway reports `Accepted` and `Programmed`; a route reports `Accepted` and `ResolvedRefs` per parent. Read `k describe` for the reasons.

## Example

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: web-gw, namespace: infra}
spec:
  gatewayClassName: eg
  listeners:
    - name: http
      protocol: HTTP
      port: 80
      allowedRoutes:
        namespaces: {from: All}          # Same (default) | All | Selector
    - name: https
      protocol: HTTPS
      port: 443
      hostname: "*.example.com"
      tls:
        mode: Terminate
        certificateRefs: [{kind: Secret, name: wildcard-tls}]
      allowedRoutes: {namespaces: {from: All}}
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: shop, namespace: shop}
spec:
  parentRefs:
    - {name: web-gw, namespace: infra, sectionName: http}
  hostnames: [shop.example.com]
  rules:
    - matches: [{path: {type: PathPrefix, value: /api}}]
      backendRefs: [{name: api, port: 8080}]
    - matches: [{path: {type: PathPrefix, value: /}}]
      backendRefs:                                   # canary: 90/10 split
        - {name: web-v1, port: 80, weight: 90}
        - {name: web-v2, port: 80, weight: 10}
    - matches: [{headers: [{name: x-beta, value: "true"}]}]
      backendRefs: [{name: web-v2, port: 80}]
---
# HTTP → HTTPS redirect
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: redirect, namespace: shop}
spec:
  parentRefs: [{name: web-gw, namespace: infra, sectionName: http}]
  hostnames: [secure.example.com]
  rules:
    - filters:
        - type: RequestRedirect
          requestRedirect: {scheme: https, statusCode: 301}
```

**Ingress → Gateway API mapping** (a likely task: "migrate this Ingress"):

| Ingress | Gateway API |
|---|---|
| `ingressClassName` | Gateway `gatewayClassName` (+ the route's `parentRefs` to the Gateway) |
| `rules[].host` | HTTPRoute `hostnames` |
| `paths[].path` + `pathType: Prefix/Exact` | `matches[].path.type: PathPrefix/Exact` + `value` |
| `backend.service.name/port.number` | `backendRefs[].name` / `port` |
| `tls[].secretName` | Gateway listener `tls.certificateRefs` (HTTPS listener) |

```bash
k get gatewayclass ; k get gateway -A ; k get httproute -A
k describe gateway web-gw -n infra        # listener status, attached routes, address
k describe httproute shop -n shop         # Accepted / ResolvedRefs conditions
k api-resources --api-group=gateway.networking.k8s.io
k explain httproute.spec.rules.matches
```

## Lab (Envoy Gateway quickstart; check the current version on gateway.envoyproxy.io)
1. Install it (this also installs the Gateway API CRDs):
   ```bash
   helm install eg oci://docker.io/envoyproxy/gateway-helm --version <latest> -n envoy-gateway-system --create-namespace
   k wait --timeout=5m -n envoy-gateway-system deploy/envoy-gateway --for=condition=Available
   ```
2. Create the GatewayClass:
   ```yaml
   apiVersion: gateway.networking.k8s.io/v1
   kind: GatewayClass
   metadata: {name: eg}
   spec: {controllerName: gateway.envoyproxy.io/gatewayclass-controller}
   ```
3. Create the `web-gw` Gateway (HTTP listener only) and the `shop` HTTPRoute with two backends (`hashicorp/http-echo` printing `v1` / `v2`).
4. Reach it: the Gateway's LoadBalancer Service stays pending on kind, so port-forward to the generated Envoy Service:
   ```bash
   SVC=$(k get svc -n envoy-gateway-system -l gateway.envoyproxy.io/owning-gateway-name=web-gw -o name)
   k -n envoy-gateway-system port-forward $SVC 8888:80 &
   for i in $(seq 20); do curl -s -H 'Host: shop.example.com' localhost:8888/; done | sort | uniq -c   # about 18 v1 / 2 v2
   ```
5. Move the route's backend Service into a different namespace and read the `ResolvedRefs: False (RefNotPermitted)` condition. Fix it with a ReferenceGrant:
   ```yaml
   apiVersion: gateway.networking.k8s.io/v1beta1
   kind: ReferenceGrant
   metadata: {name: allow-shop, namespace: backend}
   spec:
     from: [{group: gateway.networking.k8s.io, kind: HTTPRoute, namespace: shop}]
     to:   [{group: "", kind: Service}]
   ```
6. Convert your Ingress from 5.5 into a Gateway + HTTPRoute using the mapping table.

## Pitfalls
- Route in namespace `shop`, Gateway in `infra` with the default `allowedRoutes: Same` → the route is not accepted. Use `from: All` or `Selector`.
- `sectionName` must match a listener `name`.
- Gateway API CRDs come in "standard" and "experimental" channels. In recent releases (checked in v1.7.1) all the route types (HTTPRoute, GRPCRoute, TLSRoute, TCPRoute, UDPRoute) are in the standard channel, but older installs have TLSRoute, TCPRoute and UDPRoute only in the experimental one. See what a cluster has with `k api-resources --api-group=gateway.networking.k8s.io`.
- ReferenceGrant is `v1` from Gateway API v1.5. Older installs only have `v1beta1`.
- A ReferenceGrant goes in the namespace of the Service (or Secret), not of the route. It does not let a route attach to a Gateway: that is `allowedRoutes`.
