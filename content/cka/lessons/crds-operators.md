# CRDs and operators

## Key ideas
- A **CustomResourceDefinition** adds a new resource type (`kind`) to the API. Instances are **custom resources** (CRs). They are stored in etcd and work with kubectl like built-ins.
- An **operator** = CRDs + a controller (usually a Deployment) that watches those CRs and acts on them (creates Deployments, certificates, databases…). Examples: cert-manager, Prometheus Operator, CloudNativePG.
- Installing an operator usually means applying its CRDs + RBAC + controller Deployment, through **Helm** or a manifest URL.
- CRD key fields: `group`, `names` (kind, plural, singular, shortNames), `scope` (Namespaced/Cluster), `versions[]` (each with `served`, `storage`, and an `openAPIV3Schema`).

Try the three kinds of `spec` first without the controller, then with it:

{{visualization: crd-lifecycle}}

```yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backups.ops.example.com          # <plural>.<group>
spec:
  group: ops.example.com
  scope: Namespaced
  names: {kind: Backup, plural: backups, singular: backup, shortNames: [bk]}
  versions:
    - name: v1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              required: [schedule]
              properties:
                schedule: {type: string}
                retention: {type: integer, minimum: 1}
      additionalPrinterColumns:
        - {name: Schedule, type: string, jsonPath: .spec.schedule}
---
apiVersion: ops.example.com/v1
kind: Backup
metadata: {name: nightly}
spec: {schedule: "0 2 * * *", retention: 7}
```

## Commands

```bash
k get crd
k get crd backups.ops.example.com -o yaml | less
k api-resources --api-group=ops.example.com
k explain backup.spec                 # works because the CRD has a schema
k get bk ; k describe backup nightly

# install a real operator: cert-manager
helm repo add jetstack https://charts.jetstack.io && helm repo update
helm install cert-manager jetstack/cert-manager -n cert-manager --create-namespace --set crds.enabled=true
k get crd | grep cert-manager
k get pods -n cert-manager
```

Then use the operator through its CRs:

```yaml
apiVersion: cert-manager.io/v1
kind: Issuer
metadata: {name: selfsigned, namespace: default}
spec: {selfSigned: {}}
---
apiVersion: cert-manager.io/v1
kind: Certificate
metadata: {name: demo-cert, namespace: default}
spec:
  secretName: demo-tls
  dnsNames: [demo.example.com]
  issuerRef: {name: selfsigned, kind: Issuer}
```

```bash
k get certificate demo-cert            # READY True
k get secret demo-tls                  # created by the operator
k logs -n cert-manager deploy/cert-manager
```

## Lab
1. Apply the `Backup` CRD and CR. Try a CR without `schedule` and one with `retention: 0`, and read the validation errors.
2. Use `k get bk` (short name) and confirm the printer column shows.
3. Install cert-manager with Helm, create the Issuer and Certificate, and confirm the Secret appears.
4. Delete the CRD and observe that all `Backup` objects are deleted with it.

## Pitfalls
- Creating a CR before its CRD is "Established": `no matches for kind`. Wait or check `k get crd <name>`.
- Deleting a CRD deletes **all** its custom resources.
