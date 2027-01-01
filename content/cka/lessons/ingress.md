# Ingress controllers and Ingress resources

## Key ideas
- An **Ingress** resource declares HTTP(S) routing (host and path → Service:port, TLS). It does **nothing without an Ingress controller** (Traefik, HAProxy, NGINX-based controllers, cloud LBs…). Note: the community `ingress-nginx` project was retired in 2026; exam clusters may still run some controller, so just use the one installed.
- `ingressClassName` selects the controller (`k get ingressclass`; one may be marked default with the annotation `ingressclass.kubernetes.io/is-default-class: "true"`).
- `pathType`: `Prefix` (by path element: `/api` matches `/api/v1`, not `/apis`), `Exact`, or `ImplementationSpecific`.
- TLS: a `kubernetes.io/tls` Secret in the **same namespace** as the Ingress, listed under `tls[].secretName` with its `hosts`.
- The backend Service must be in the same namespace as the Ingress.

Send `/api/v1` and `/apis`, then change the `pathType` to `Exact`:

{{visualization: ingress-routing}}

```bash
k get ingressclass
k create ingress web --class=traefik \
  --rule="shop.example.com/=web:80" \
  --rule="shop.example.com/api*=api:8080" \
  --rule="secure.example.com/*=web:80,tls=web-tls" $do
k describe ingress web
curl -H 'Host: shop.example.com' http://<node-ip>:<controller-nodeport>/
```
(In `--rule`, a trailing `*` means `pathType: Prefix`; without it, `Exact`.)

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata: {name: web, namespace: default}
spec:
  ingressClassName: traefik
  tls:
    - hosts: [secure.example.com]
      secretName: web-tls
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend: {service: {name: web, port: {number: 80}}}
          - path: /api
            pathType: Prefix
            backend: {service: {name: api, port: {number: 8080}}}
```

## Lab
1. Install Traefik as the controller, exposed on NodePort 30080 (mapped by the kind config):
   ```bash
   helm repo add traefik https://traefik.github.io/charts && helm repo update
   helm install traefik traefik/traefik -n traefik --create-namespace \
     --set service.type=NodePort --set ports.web.nodePort=30080
   k get ingressclass        # traefik
   ```
2. Deploy `web` and `api` (for example `hashicorp/http-echo` with different `-text` args, listening on 5678) and their Services.
3. Create the Ingress above (without TLS) and `curl -H 'Host: shop.example.com' localhost:30080/api`.
4. Create a self-signed cert (`openssl req -x509 -nodes -newkey rsa:2048 -keyout tls.key -out tls.crt -subj "/CN=secure.example.com" -days 30`), `k create secret tls web-tls --cert=tls.crt --key=tls.key`, and add TLS (you would need the websecure port mapped to test it; reading the YAML is enough for the exam).
5. Set a wrong backend Service name and read `k describe ingress` (backend error).
