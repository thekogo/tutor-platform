# PersistentVolumes, PersistentVolumeClaims, access modes and reclaim policies

## Key ideas
- **PV** (cluster-scoped) = a piece of storage, created by an admin (static) or by a provisioner (dynamic). **PVC** (namespaced) = a request for storage. The control plane **binds** a PVC to one PV, one-to-one.
- A PVC binds to a PV when all of these match:
  - **storageClassName** is equal (`""` means "no class", which is different from leaving the field out, which means "use the default class")
  - **accessModes**: the PV offers what the PVC asks for
  - **capacity** ≥ request
  - **volumeMode** (Filesystem/Block) and any `selector` / `volumeName`
- **Access modes**:
  - `ReadWriteOnce` (RWO): read-write by **one node** (several Pods on that node can share it)
  - `ReadOnlyMany` (ROX): read-only by many nodes
  - `ReadWriteMany` (RWX): read-write by many nodes (NFS, CephFS…)
  - `ReadWriteOncePod` (RWOP): read-write by **one Pod** (CSI only)
- **Reclaim policy** (what happens to the PV when its PVC is deleted):
  - `Retain`: PV becomes `Released`; data is kept; an admin must clean it up (delete the PV, or clear `spec.claimRef` to make it `Available` again).
  - `Delete`: PV and backing storage are deleted (the default for dynamically provisioned PVs).
  - `Recycle`: deprecated.
- PV phases: `Available` → `Bound` → `Released` (→ `Failed`). PVC phases: `Pending` → `Bound`.
- A PVC in use by a Pod is protected (`kubernetes.io/pvc-protection` finalizer); deleting it waits until the Pod is gone.

Change one field at a time and read why the claim stays Pending:

{{visualization: pvc-binding}}

## The trio (memorise this)

```yaml
apiVersion: v1
kind: PersistentVolume
metadata: {name: pv-data}
spec:
  capacity: {storage: 1Gi}
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  storageClassName: manual
  hostPath: {path: /mnt/data}           # lab only; real clusters use nfs/csi
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: pvc-data, namespace: default}
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: manual
  resources: {requests: {storage: 500Mi}}
---
apiVersion: v1
kind: Pod
metadata: {name: web}
spec:
  containers:
    - name: nginx
      image: nginx
      volumeMounts: [{name: data, mountPath: /usr/share/nginx/html}]
  volumes:
    - name: data
      persistentVolumeClaim: {claimName: pvc-data}
```

```bash
k get pv,pvc
k describe pvc pvc-data          # Events explain why it is Pending
k get pv pv-data -o jsonpath='{.spec.claimRef.name}'
k patch pv pv-data -p '{"spec":{"persistentVolumeReclaimPolicy":"Delete"}}'
k patch pv pv-data --type=json -p='[{"op":"remove","path":"/spec/claimRef"}]'   # Released → Available
```

## Lab
1. Apply the trio. `PVC Bound` to `pv-data` with **capacity 1Gi** (the whole PV, not 500Mi). Write a file through the Pod.
2. Delete the Pod and the PVC. PV is `Released` and the data is still on the node under `/mnt/data`. Recreate the PVC: it stays **Pending**, because a Released PV is not rebound. Remove the `claimRef` and watch it bind.
3. Create a PVC asking for `ReadWriteMany` against a PV that offers only RWO. Read the Pending reason.
4. Create a PVC that leaves out `storageClassName` on kind and see it bind to a **dynamic** PV of the default class instead of your manual one.
5. Change the reclaim policy of a dynamic PV to `Retain` before deleting its PVC, and confirm the PV survives.

## Pitfalls
- Omitting `storageClassName` in a PVC when the task wants it bound to a static PV: the default StorageClass grabs it. Set the class (or `""`) explicitly.
- RWO does not mean "one Pod". Two Pods on the same node can mount it; use RWOP for one Pod.
- The Pod stays `Pending` with "persistentvolumeclaim not found" or "unbound immediate PersistentVolumeClaims". Fix the PVC first.
