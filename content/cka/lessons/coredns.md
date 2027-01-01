# CoreDNS

## Key ideas
- CoreDNS runs as a Deployment `coredns` in kube-system behind the Service `kube-dns` (ClusterIP usually `10.96.0.10`). kubelet writes this IP into every Pod's `/etc/resolv.conf` (`dnsPolicy: ClusterFirst`).
- Names:
  - Service: `<svc>.<ns>.svc.cluster.local` (A/AAAA → ClusterIP; headless → Pod IPs)
  - StatefulSet Pod behind a headless Service: `<pod>.<svc>.<ns>.svc.cluster.local`
  - Pod: `<ip-with-dashes>.<ns>.pod.cluster.local`
  - SRV records for named ports: `_http._tcp.<svc>.<ns>.svc.cluster.local`
- A Pod's resolv.conf has `search <ns>.svc.cluster.local svc.cluster.local cluster.local` and `options ndots:5`, so `web` resolves within the same namespace and `web.other` resolves across namespaces.

Look up each name from a Pod in `dev`. Count how many tries each one takes:

{{visualization: dns-lookup}}

- Configuration is the **Corefile** in ConfigMap `coredns` (kube-system). The CoreDNS `reload` plugin picks up edits after a short time; or `k -n kube-system rollout restart deploy coredns`.
- `dnsPolicy`: `ClusterFirst` (default), `Default` (inherit the node's resolv.conf), `None` (use `dnsConfig` only), `ClusterFirstWithHostNet` (for hostNetwork Pods).

```bash
k -n kube-system get deploy coredns ; k -n kube-system get svc kube-dns
k -n kube-system get cm coredns -o yaml
k run tmp --image=busybox:1.36 --rm -it --restart=Never -- sh -c 'cat /etc/resolv.conf; nslookup kubernetes.default'
k -n kube-system logs -l k8s-app=kube-dns
```

Corefile with a custom stub domain and a static host entry:

```
.:53 {
    errors
    health { lameduck 5s }
    ready
    kubernetes cluster.local in-addr.arpa ip6.arpa {
       pods insecure
       fallthrough in-addr.arpa ip6.arpa
       ttl 30
    }
    hosts {
       10.0.0.50 legacy.internal
       fallthrough
    }
    prometheus :9153
    forward . /etc/resolv.conf
    cache 30
    loop
    reload
    loadbalance
}
corp.example:53 {
    forward . 10.0.0.53
}
```

## Lab
1. From busybox, resolve `kubernetes.default`, `kube-dns.kube-system.svc.cluster.local`, and a Service in another namespace by its short name (fails) and by `name.ns` (works).
2. Create a StatefulSet with a headless Service and resolve `web-0.web`.
3. Add the `hosts` block above to the Corefile and resolve `legacy.internal` from a Pod.
4. Scale CoreDNS to 0, see name resolution fail (IP access still works), then scale it back to 2.
5. Create a Pod with `dnsPolicy: None` and a custom `dnsConfig` (nameserver 1.1.1.1) and check its resolv.conf.

## Pitfalls
- `nslookup` in some busybox versions prints odd errors for search domains. Use `busybox:1.36` or `registry.k8s.io/e2e-test-images/jessie-dnsutils` for reliable results.
- Indentation errors in the Corefile crash CoreDNS (CrashLoopBackOff). Check its logs.
