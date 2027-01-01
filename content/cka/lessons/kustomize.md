# Kustomize

## Key ideas
- Kustomize is template-free: a **base** of plain YAML plus **overlays** that patch it. It is built into kubectl (`kubectl kustomize`, `kubectl apply -k`).
- `kustomization.yaml` fields: `resources`, `namespace`, `namePrefix`/`nameSuffix`, `labels` (newer; `commonLabels` is deprecated), `commonAnnotations`, `images` (change image name/tag), `replicas`, `patches` (strategic merge or JSON6902, with an optional `target`), `configMapGenerator`/`secretGenerator` (add a content hash suffix, so a config change rolls the Pods).

```
app/
├── base/
│   ├── deployment.yaml
│   ├── service.yaml
│   └── kustomization.yaml
└── overlays/
    └── prod/
        ├── kustomization.yaml
        └── replicas-patch.yaml
```

```yaml
# base/kustomization.yaml
resources: [deployment.yaml, service.yaml]
labels:
  - pairs: {app: web}
    includeSelectors: true
---
# overlays/prod/kustomization.yaml
resources: [../../base]
namespace: prod
namePrefix: prod-
images:
  - {name: nginx, newTag: "1.27"}
patches:
  - path: replicas-patch.yaml
  - target: {kind: Deployment, name: web}
    patch: |-
      - op: add
        path: /spec/template/spec/containers/0/env
        value: [{name: ENV, value: prod}]
configMapGenerator:
  - name: web-cfg
    literals: [MODE=prod]
---
# overlays/prod/replicas-patch.yaml   (strategic merge: only the fields you change, plus identity)
apiVersion: apps/v1
kind: Deployment
metadata: {name: web}
spec: {replicas: 4}
```

What the main fields do to the output:

{{visualization: kustomize-render}}

```bash
kubectl kustomize overlays/prod            # preview the rendered output
kubectl apply -k overlays/prod
kubectl diff -k overlays/prod
kubectl delete -k overlays/prod
```

## Lab
1. Build the tree above (generate `deployment.yaml` with `k create deploy web --image=nginx $do`). Render the prod overlay and check the name `prod-web`, namespace `prod`, image tag 1.27, 4 replicas and the env var.
2. Apply it (create the `prod` namespace first, or add a Namespace resource to the overlay).
3. Change a literal in the configMapGenerator, re-apply, and watch the ConfigMap name hash change and the Deployment roll.
4. Add a `dev` overlay with 1 replica and `namePrefix: dev-`.

## Pitfalls
- `kubectl apply -f dir/` ignores kustomization.yaml. Use `-k`.
- A strategic-merge patch must keep `apiVersion`, `kind` and `metadata.name` so Kustomize can find the target.
