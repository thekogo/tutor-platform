# Network Policies

## Key ideas
- Without any NetworkPolicy, all traffic is allowed. A policy needs a CNI that **enforces** it (Calico, Cilium, … ; plain Flannel does not).
- A policy selects Pods with `podSelector` (`{}` = all Pods in the policy's namespace). For each direction listed in `policyTypes`, selected Pods become **deny-all except what some policy allows**.
- Policies are **additive** (a union of allows). Order does not matter. There is no explicit deny.
- Peers in `from` / `to`: `podSelector` (same namespace), `namespaceSelector`, both combined, or `ipBlock` (`cidr`, `except`).
- **The classic trap**:

```yaml
from:
  - namespaceSelector: {matchLabels: {team: a}}
    podSelector: {matchLabels: {app: api}}     # ONE item → AND: api Pods in team=a namespaces
---
from:
  - namespaceSelector: {matchLabels: {team: a}}
  - podSelector: {matchLabels: {app: api}}     # TWO items → OR: anything in team=a namespaces, OR api Pods in my namespace
```

Try `job in team-a` with the AND form, then with the OR form:

{{visualization: network-policy}}

- Namespaces automatically carry the label `kubernetes.io/metadata.name=<name>`, which is handy for selecting a namespace by name.
- If you default-deny **egress**, also allow DNS (UDP and TCP 53 to kube-dns), or every name lookup fails.

## Templates

```yaml
# 1) default deny all ingress + egress in a namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: default-deny, namespace: prod}
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
---
# 2) allow DNS egress for every Pod in the namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: allow-dns, namespace: prod}
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
    - to:
        - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: kube-system}}
          podSelector: {matchLabels: {k8s-app: kube-dns}}
      ports: [{protocol: UDP, port: 53}, {protocol: TCP, port: 53}]
---
# 3) db accepts only from api Pods on 5432; api may only talk to db
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: db-ingress, namespace: prod}
spec:
  podSelector: {matchLabels: {app: db}}
  policyTypes: [Ingress]
  ingress:
    - from: [{podSelector: {matchLabels: {app: api}}}]
      ports: [{protocol: TCP, port: 5432}]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: api-egress, namespace: prod}
spec:
  podSelector: {matchLabels: {app: api}}
  policyTypes: [Egress]
  egress:
    - to: [{podSelector: {matchLabels: {app: db}}}]
      ports: [{protocol: TCP, port: 5432}]
---
# 4) allow from the monitoring namespace and from an external CIDR
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: web-ingress, namespace: prod}
spec:
  podSelector: {matchLabels: {app: web}}
  policyTypes: [Ingress]
  ingress:
    - from:
        - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: monitoring}}
        - ipBlock: {cidr: 203.0.113.0/24, except: [203.0.113.7/32]}
      ports: [{port: 80}]
```

## Lab (needs Calico from lab setup)
1. Namespace `prod` with Deployments `web`, `api` and `db` (nginx is fine for all; label them `app=...`) and Services for each.
2. From a busybox Pod in `prod`, confirm everything can reach everything.
3. Apply default-deny. Confirm everything fails, including DNS (`nslookup db` times out).
4. Add allow-dns, then the db/api policies. Test: api→db works, web→db fails, api→web fails.
5. Rewrite one policy using the AND form and then the OR form, and test the difference with a Pod in another namespace.
6. Practise reading: given a policy YAML, write down in words what it allows before testing it.

## Pitfalls
- Forgetting `policyTypes: [Egress]`: an `egress:` section without it may still be inferred, but an **egress-only deny** needs `policyTypes` explicitly. Always write `policyTypes`.
- Port in a policy = the **Pod's** port (targetPort), not the Service port.
- Writing `podSelector` at the wrong indentation, which turns an AND into an OR.
