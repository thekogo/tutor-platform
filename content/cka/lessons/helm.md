# Helm

## Key ideas
- A **chart** is a package of templated manifests plus `values.yaml`. A **release** is an installed instance of a chart in a namespace. Each install, upgrade or rollback creates a new **revision** (stored as Secrets in the release namespace).
- The CKA expects you to **use** charts (add repo, install, set values, upgrade, roll back, inspect), not write them.
- Helm 4 was released in late 2025. The everyday commands below are the same in Helm 3 and 4.

## Commands

```bash
helm repo add podinfo https://stefanprodan.github.io/podinfo
helm repo update
helm search repo podinfo                       # add --versions to see all versions
helm show values podinfo/podinfo | less        # every configurable value
helm show chart podinfo/podinfo

helm install web podinfo/podinfo -n demo --create-namespace \
  --set replicaCount=2 --set service.type=NodePort --version 6.7.1
helm install web2 podinfo/podinfo -n demo -f my-values.yaml
helm list -n demo ; helm list -A
helm status web -n demo
helm get values web -n demo                    # only user-supplied values (add --all for everything)
helm get manifest web -n demo                  # rendered YAML that was applied

helm upgrade web podinfo/podinfo -n demo --reuse-values --set replicaCount=3
helm upgrade --install web podinfo/podinfo -n demo -f my-values.yaml   # idempotent
helm history web -n demo
helm rollback web 1 -n demo
helm uninstall web -n demo

helm template web podinfo/podinfo --set replicaCount=2 > rendered.yaml  # render only, no install
helm pull podinfo/podinfo --untar               # inspect the chart files locally
```

The values after an upgrade depend on how you run it:

{{visualization: helm-upgrade-values}}

## Lab
1. Install podinfo as release `web` in `demo` with 2 replicas. Confirm with `k get deploy -n demo`.
2. Upgrade to 3 replicas with `--reuse-values`, then `helm history`, then roll back to revision 1. Confirm 2 replicas.
3. Write `values.yaml` with `ui.message: "hello CKA"` and `service.type: NodePort`, and upgrade with `-f`. Check with `helm get values`.
4. Install **metrics-server** from its official chart (repo `https://kubernetes-sigs.github.io/metrics-server/`) into kube-system with `--set args={--kubelet-insecure-tls}`, a typical "install a cluster component with Helm" task.
5. `helm template` a chart and find the Deployment it would create.

## Pitfalls
- Forgetting `-n <ns>` on `helm list/upgrade/rollback`: Helm looks in the current namespace and reports "release not found".
- `helm upgrade` with `--set` or `-f` but **without** `--reuse-values` drops the values you set earlier: whatever you do not pass again goes back to the chart default.
- A task that says "install version X" needs `--version X`.
