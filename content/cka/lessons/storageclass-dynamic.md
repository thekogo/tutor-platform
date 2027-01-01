# StorageClasses and dynamic provisioning

## Key ideas
- A **StorageClass** describes a "kind" of storage: `provisioner` (a CSI driver name such as `ebs.csi.aws.com`, or `rancher.io/local-path`), `parameters` (driver-specific), `reclaimPolicy` (default Delete), `volumeBindingMode`, `allowVolumeExpansion`, `mountOptions`.
- **Dynamic provisioning**: a PVC naming a StorageClass (or none, when a default exists) makes the provisioner create a PV automatically.
- **Default StorageClass**: annotation `storageclass.kubernetes.io/is-default-class: "true"`. PVCs without `storageClassName` get it (through the DefaultStorageClass admission plugin).
- `volumeBindingMode`:
  - `Immediate`: provision and bind as soon as the PVC is created (may pick a zone or node where the Pod cannot run).
  - `WaitForFirstConsumer`: wait until a Pod using the PVC is scheduled, then provision in the right topology. The PVC stays **Pending until a Pod uses it**, which is normal.
- `allowVolumeExpansion: true` lets you **grow** a PVC by editing `spec.resources.requests.storage` (never shrink).
- `kubernetes.io/no-provisioner` = a class for static local PVs, used with WaitForFirstConsumer.

Compare the two binding modes for a Pod that can only run in one zone. Then delete the claim:

{{visualization: storageclass-behaviour}}

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast
  annotations:
    storageclass.kubernetes.io/is-default-class: "false"
provisioner: rancher.io/local-path          # on kind; in the exam use whatever provisioner exists
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: fast-claim}
spec:
  storageClassName: fast
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 1Gi}}
```

```bash
k get sc                                     # (default) marker, PROVISIONER, RECLAIMPOLICY, VOLUMEBINDINGMODE
k patch sc standard -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"false"}}}'
k patch sc fast     -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'
k patch pvc fast-claim -p '{"spec":{"resources":{"requests":{"storage":"2Gi"}}}}'   # expand
k get pv -o custom-columns=NAME:.metadata.name,CLAIM:.spec.claimRef.name,SC:.spec.storageClassName,POLICY:.spec.persistentVolumeReclaimPolicy
```

## Lab
1. On kind, `k get sc` shows `standard (default)` with `rancher.io/local-path` and `WaitForFirstConsumer`. Create a PVC and see it Pending. Create a Pod using it and see the PVC become Bound and a PV appear.
2. Create the `fast` class above. Make it the default and remove the default flag from `standard` (only one class should be default).
3. Create a PVC on `fast`, use it in a Pod, delete both, and confirm the PV is kept (Retain).
4. Try expanding a PVC on a class **without** `allowVolumeExpansion` and read the error. (local-path does not support expansion even with the flag; the task in the exam will use a provisioner that does, so focus on the commands.)
5. Create a StatefulSet with `volumeClaimTemplates` using `storageClassName: fast` and scale it to 3. Count the PVCs.

## Pitfalls
- Two default StorageClasses: new PVCs without a class get the most recently created default. Avoid it; there should be exactly one.
- A PVC Pending with `WaitForFirstConsumer` is not an error.
- Changing a StorageClass's parameters does not affect PVs that already exist (most StorageClass fields are immutable; delete and recreate the class).
