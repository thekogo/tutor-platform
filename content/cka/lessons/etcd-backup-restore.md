# etcd backup and restore

## Key ideas
- On kubeadm, etcd is a static Pod listening on `https://127.0.0.1:2379` (and the node IP), using mutual TLS. You need **three files**: CA cert, client cert, client key. Copy their paths from `/etc/kubernetes/manifests/etcd.yaml`:
  - `--trusted-ca-file` → `--cacert`
  - `--cert-file` → `--cert`
  - `--key-file` → `--key`
- **Backup**: `etcdctl snapshot save` (talks to the live server, so it needs the endpoint and certs).
- **Restore**: `etcdutl snapshot restore` (offline file operation, no certs needed) into a **new data dir**, then point etcd at it. (`etcdctl snapshot restore` is deprecated and removed in etcd 3.6+; use etcdutl when it is available.)
- `ETCDCTL_API=3` is the default in current etcdctl, but setting it does no harm and old exam material uses it.

Every path you need is in the etcd manifest. Go through the tabs in order:

{{visualization: etcd-restore-files}}

## Backup

```bash
sudo grep -E 'trusted-ca-file|cert-file|key-file|listen-client-urls|data-dir' /etc/kubernetes/manifests/etcd.yaml

sudo ETCDCTL_API=3 etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/server.crt \
  --key=/etc/kubernetes/pki/etcd/server.key \
  snapshot save /opt/backup/etcd-snap.db

sudo etcdutl snapshot status /opt/backup/etcd-snap.db -w table     # hash, revision, total keys, size
```

If `etcdctl` is not installed on the node, use the one in the etcd Pod. `/var/lib/etcd` inside the Pod is a hostPath, so the file lands on the node:

```bash
kubectl -n kube-system exec etcd-cp1 -- etcdctl --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt \
  --key=/etc/kubernetes/pki/etcd/server.key snapshot save /var/lib/etcd/snap.db
sudo cp /var/lib/etcd/snap.db /opt/backup/
```

## Restore (single control plane)

```bash
# 1) stop the apiserver (and etcd) so nothing writes during the restore
sudo mkdir -p /root/manifests-bak
sudo mv /etc/kubernetes/manifests/kube-apiserver.yaml /etc/kubernetes/manifests/etcd.yaml /root/manifests-bak/

# 2) restore into a NEW directory
sudo etcdutl snapshot restore /opt/backup/etcd-snap.db --data-dir /var/lib/etcd-restore

# 3) point etcd's hostPath volume at the new directory
sudo vi /root/manifests-bak/etcd.yaml
#    volumes:
#    - hostPath: {path: /var/lib/etcd-restore, type: DirectoryOrCreate}   # was /var/lib/etcd
#      name: etcd-data
# (Leaving --data-dir=/var/lib/etcd unchanged is fine: that is the path inside the container.)

# 4) put the manifests back; kubelet restarts etcd, then the apiserver
sudo mv /root/manifests-bak/etcd.yaml /root/manifests-bak/kube-apiserver.yaml /etc/kubernetes/manifests/
watch sudo crictl ps            # wait for etcd and kube-apiserver to be Running
kubectl get pods -A             # objects created after the snapshot are gone
```

If the control-plane Pods misbehave after the restore, restart the kubelet (`sudo systemctl restart kubelet`) and give controller-manager and scheduler a minute.

## Lab
1. Create Deployment `before-backup`. Take a snapshot. Create Deployment `after-backup`.
2. Restore the snapshot as above. Confirm `before-backup` exists and `after-backup` does not.
3. Repeat the whole thing **without notes**, using only the docs page "Operating etcd clusters for Kubernetes". Target: 8 minutes.
4. Try `etcdctl snapshot save` with a wrong `--cert` and read the error (`authentication handshake failed` / `bad certificate`).
5. Run `etcdctl member list -w table` and `etcdctl endpoint health` with the same flags.

## Pitfalls
- Using `/etc/kubernetes/pki/apiserver-etcd-client.crt` vs `etcd/server.crt`: both can authenticate. Use the paths the task gives, or the ones in etcd.yaml.
- Restoring into the **existing** `/var/lib/etcd` without stopping etcd first, which corrupts it.
- Saving the snapshot to the path the task asks for **on the right host**.
