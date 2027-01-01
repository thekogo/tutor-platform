# Volume types

## Key ideas
A volume is declared once in `spec.volumes` and mounted per container via `volumeMounts` (`mountPath`, optional `subPath`, `readOnly`).

| Type | Lifetime | Use |
|---|---|---|
| `emptyDir` | the Pod (survives container restarts, deleted with the Pod) | scratch space, sharing between containers; `medium: Memory` = tmpfs, `sizeLimit` |
| `hostPath` | the node | node agents reading `/var/log` and similar; ties the Pod to a node; security risk (blocked by PSA baseline) |
| `configMap`, `secret`, `downwardAPI` | API-backed | inject config, credentials and Pod metadata as files |
| `projected` | API-backed | combine several of the above (and SA tokens) into one directory |
| `persistentVolumeClaim` | independent of the Pod | real persistent storage (6.2) |
| `ephemeral` (generic ephemeral volume) | the Pod, but provisioned through a StorageClass | per-Pod scratch on real storage |
| `csi` / `nfs` / `iscsi` … | external | usually used through PVs |

Write a file and see what it survives:

{{visualization: volume-lifetime}}

```yaml
spec:
  containers:
    - name: app
      image: busybox:1.36
      command: ['sh', '-c', 'echo $(date) > /cache/t; cat /etc/podinfo/labels; sleep 3600']
      volumeMounts:
        - {name: cache, mountPath: /cache}
        - {name: podinfo, mountPath: /etc/podinfo}
        - {name: node-logs, mountPath: /host-logs, readOnly: true}
  volumes:
    - name: cache
      emptyDir: {sizeLimit: 100Mi}
    - name: podinfo
      downwardAPI:
        items: [{path: labels, fieldRef: {fieldPath: metadata.labels}}]
    - name: node-logs
      hostPath: {path: /var/log, type: Directory}
```

## Lab
1. Create the Pod above. Kill the container (`k exec -- kill 1`) and confirm `/cache/t` survives the restart. Delete the Pod and confirm the data is gone.
2. Write a `projected` volume that combines a ConfigMap and a Secret into `/etc/app`.
3. Mount the same `emptyDir` in two containers, writing from one and reading from the other.
