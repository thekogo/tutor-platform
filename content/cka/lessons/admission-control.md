# Admission control and Pod Security Admission

## Key ideas
- Request flow in the apiserver: **authentication → authorization → mutating admission → schema validation → validating admission → etcd**.
- Admission plugins are enabled with `--enable-admission-plugins=` in `/etc/kubernetes/manifests/kube-apiserver.yaml` (kubeadm sets `NodeRestriction`; many plugins such as `NamespaceLifecycle`, `LimitRanger`, `ServiceAccount`, `DefaultStorageClass`, `ResourceQuota`, `PodSecurity`, the webhook plugins and `ValidatingAdmissionPolicy` are on by default). Disable with `--disable-admission-plugins=`.
- **Dynamic admission**: `MutatingWebhookConfiguration` / `ValidatingWebhookConfiguration` (call an external service) and **ValidatingAdmissionPolicy** (CEL rules in-cluster, no webhook).
- **Pod Security Admission (PSA)** enforces the Pod Security Standards per namespace via labels:
  - levels: `privileged` (anything), `baseline` (blocks hostNetwork, privileged, hostPath and similar), `restricted` (also requires runAsNonRoot, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]`, `seccompProfile: RuntimeDefault`)
  - modes: `enforce` (reject), `audit` (log), `warn` (warning to the client)

Follow a request through the stages. Compare the Pod with the Deployment under `restricted`:

{{visualization: admission-pipeline}}

```bash
k label ns dev pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/warn=restricted
k label ns dev pod-security.kubernetes.io/enforce=baseline --overwrite --dry-run=server   # shows which existing Pods would violate
```

A Pod that passes `restricted`:

```yaml
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile: {type: RuntimeDefault}
  containers:
    - name: app
      image: busybox:1.36
      command: ['sleep', '3600']
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: {drop: [ALL]}
```

ValidatingAdmissionPolicy example (deny Deployments with more than 5 replicas):

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata: {name: max-replicas}
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - {apiGroups: [apps], apiVersions: [v1], operations: [CREATE, UPDATE], resources: [deployments]}
  validations:
    - expression: "object.spec.replicas <= 5"
      message: "replicas must be <= 5"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata: {name: max-replicas}
spec:
  policyName: max-replicas
  validationActions: [Deny]
```

## Lab
1. Label a namespace `enforce=restricted`. Try `k run nginx --image=nginx` there and read the rejection reasons. Then create the compliant Pod above.
2. Switch the namespace to `enforce=baseline` with `warn=restricted`, create nginx, and read the warning.
3. On lab B, add `--enable-admission-plugins=NodeRestriction,AlwaysPullImages` to the apiserver manifest. Wait for the apiserver to restart (`watch crictl ps`) and confirm new Pods get `imagePullPolicy: Always`. Revert.
4. Apply the ValidatingAdmissionPolicy and test with a 6-replica Deployment.

## Pitfalls
- A typo in the apiserver manifest takes the API down. Back up the file first (`cp kube-apiserver.yaml /root/`), **outside** the manifests directory, otherwise kubelet runs the copy too.
- PSA checks Pods, not Deployments. A Deployment is accepted, but its ReplicaSet cannot create Pods. Look at the RS events (or the `warn` message).
