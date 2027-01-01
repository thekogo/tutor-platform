# RBAC and ServiceAccounts

## Key ideas
- **Who**: users and groups (not API objects; they come from the client certificate CN = user, O = group, or from a token/OIDC) and **ServiceAccounts** (namespaced API objects, used by Pods).
- **What**: **Role** (namespaced) or **ClusterRole** (cluster-wide, or reusable) = a list of rules: `apiGroups`, `resources` (with subresources such as `pods/log` and `pods/exec`), `verbs` (get, list, watch, create, update, patch, delete, deletecollection), optional `resourceNames`.
- **Binding**: a **RoleBinding** grants a Role *or ClusterRole* inside **one namespace**. A **ClusterRoleBinding** grants a ClusterRole in **all namespaces** and for cluster-scoped resources.
- RBAC is **additive only**. There are no deny rules.
- Built-in ClusterRoles: `cluster-admin`, `admin`, `edit`, `view`. Bind them with a RoleBinding to limit them to a namespace.
- API groups: `""` = core (pods, services, secrets, configmaps, nodes, PVs…), `apps`, `batch`, `networking.k8s.io`, `rbac.authorization.k8s.io`, `storage.k8s.io`… Find with `k api-resources`.

| Want | Use |
|---|---|
| Access to Pods in namespace `dev` only | Role + RoleBinding in `dev` |
| The same read-only permissions in many namespaces | one ClusterRole + a RoleBinding per namespace |
| Access to nodes or PVs (cluster-scoped) | ClusterRole + ClusterRoleBinding |

Bind the same rules in different ways. Which binding lets jane list nodes?

{{visualization: rbac-access}}

## Commands

```bash
k create sa deployer -n dev
k create role deployer --verb=get,list,watch,create,update,patch,delete --resource=deployments.apps,pods -n dev
k create rolebinding deployer --role=deployer --serviceaccount=dev:deployer -n dev
k create clusterrole pv-reader --verb=get,list --resource=persistentvolumes
k create clusterrolebinding pv-reader --clusterrole=pv-reader --user=jane --group=ops
k create rolebinding view-dev --clusterrole=view --user=jane -n dev

# verify (this is how you check your work, and also how exam tasks get graded)
k auth can-i create deployments -n dev --as=system:serviceaccount:dev:deployer      # yes
k auth can-i delete nodes --as=jane                                                  # no
k auth can-i --list -n dev --as=system:serviceaccount:dev:deployer
k auth whoami
```

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata: {name: log-reader, namespace: dev}
rules:
  - apiGroups: [""]
    resources: [pods, pods/log]
    verbs: [get, list]
  - apiGroups: [""]
    resources: [configmaps]
    resourceNames: [app-cfg]          # only this object
    verbs: [get, update]
```

**ServiceAccounts in Pods**
- Every namespace has a `default` SA. A Pod uses `spec.serviceAccountName` (default `default`).
- The token is projected (short-lived, auto-rotated) at `/var/run/secrets/kubernetes.io/serviceaccount/token`. Disable with `automountServiceAccountToken: false`.
- `k create token <sa>` issues a short-lived token for testing.

**Create a user certificate with the CSR API** (a classic task):

```bash
openssl genrsa -out jane.key 2048
openssl req -new -key jane.key -out jane.csr -subj "/CN=jane/O=dev-team"
cat <<EOF | k apply -f -
apiVersion: certificates.k8s.io/v1
kind: CertificateSigningRequest
metadata: {name: jane}
spec:
  request: $(base64 -w0 < jane.csr)
  signerName: kubernetes.io/kube-apiserver-client
  expirationSeconds: 86400
  usages: [client auth]
EOF
k get csr
k certificate approve jane
k get csr jane -o jsonpath='{.status.certificate}' | base64 -d > jane.crt
k config set-credentials jane --client-certificate=jane.crt --client-key=jane.key --embed-certs
k config set-context jane --cluster=$(k config view --minify -o jsonpath='{.clusters[0].name}') --user=jane
k --context jane get pods        # Forbidden until you bind a role
```

## Lab
1. Create SA `ci` in `dev` that can only `get,list` Pods and read their logs in `dev`. Verify with `auth can-i` for `get pods`, `get pods/log`, `delete pods` and `get pods -n default`.
2. Run a Pod with `serviceAccountName: ci` and image `bitnami/kubectl` (or `registry.k8s.io/kubectl`), and run `kubectl get pods` from inside it. Then try `kubectl get secrets`.
3. Create user `jane` via the CSR flow. Bind the built-in `view` ClusterRole to her in `dev` only. Check that she can list Pods in `dev` but not in `default`.
4. Make a ClusterRole `node-viewer` and bind it cluster-wide to group `ops`. Test with `--as=someone --as-group=ops`.

## Pitfalls
- A RoleBinding's `subjects[].namespace` is required for ServiceAccounts. The imperative `--serviceaccount=ns:name` handles it.
- Forgetting the API group (`deployments` lives in `apps`). Imperative `--resource=deployments` resolves it for you; in YAML you must write `apiGroups: [apps]`.
- `pods/exec` needs the `create` verb (and `get` on pods).
