# Upgrade the cluster, drain and cordon

## Key ideas
- Upgrade **one minor version at a time** (1.36 → 1.37, never 1.35 → 1.37). Patch versions within a minor can be skipped.
- Order: **first control plane → other control planes → workers**.
- **Version skew** rules: the kubelet may be up to 3 minor versions **older** than the apiserver, never newer. kube-controller-manager and the scheduler may be up to 1 minor older. kubectl may be ±1 from the apiserver.
- `kubectl cordon` = mark unschedulable. `kubectl drain` = cordon + evict all Pods (respects PDBs). `kubectl uncordon` = schedulable again.
- `kubeadm upgrade` also **renews control-plane certificates**.

## Procedure (docs page "Upgrading kubeadm clusters")

```bash
## FIRST CONTROL PLANE (cp1) ###
# a) point apt at the new minor repo
sudo sed -i 's/v1.36/v1.37/' /etc/apt/sources.list.d/kubernetes.list
sudo apt-get update
apt-cache madison kubeadm | head                       # find the exact version, for example 1.37.1-1.1

# b) upgrade kubeadm
sudo apt-mark unhold kubeadm && sudo apt-get install -y kubeadm='1.37.1-*' && sudo apt-mark hold kubeadm
kubeadm version -o short

# c) plan + apply
sudo kubeadm upgrade plan
sudo kubeadm upgrade apply v1.37.1                    # on additional control planes: sudo kubeadm upgrade node

# d) drain, upgrade kubelet + kubectl, restart, uncordon
kubectl drain cp1 --ignore-daemonsets
sudo apt-mark unhold kubelet kubectl && sudo apt-get install -y kubelet='1.37.1-*' kubectl='1.37.1-*' && sudo apt-mark hold kubelet kubectl
sudo systemctl daemon-reload && sudo systemctl restart kubelet
kubectl uncordon cp1

## EACH WORKER (w1) ###
# on w1: repo + kubeadm as in a) and b), then
sudo kubeadm upgrade node                              # updates the local kubelet config
# from the control plane:
kubectl drain w1 --ignore-daemonsets --delete-emptydir-data
# on w1:
sudo apt-mark unhold kubelet kubectl && sudo apt-get install -y kubelet='1.37.1-*' kubectl='1.37.1-*' && sudo apt-mark hold kubelet kubectl
sudo systemctl daemon-reload && sudo systemctl restart kubelet
# from the control plane:
kubectl uncordon w1
kubectl get nodes          # VERSION column shows each node's kubelet version
```

Drain flags:
- `--ignore-daemonsets`: DaemonSet Pods cannot be evicted (they would come straight back), so skip them.
- `--delete-emptydir-data`: allow eviction of Pods using emptyDir (that data is lost).
- `--force`: also delete bare Pods not managed by a controller (they are **not** recreated).

Start with no flags and add them until the drain finishes. Then try the other kinds of Pod:

{{visualization: drain-node}}

## Lab
1. Build lab B on v1.36. Run the full upgrade to v1.37 on cp1 and both workers. Time yourself; aim for under 15 minutes for cp + 1 worker.
2. Create a bare Pod (`k run bare --image=nginx`) on a worker and try `kubectl drain` without `--force`. Read the error, then decide.
3. Create a PDB with `minAvailable` equal to the replica count and watch drain retry.
4. Compare `kubectl version` (server) and `kubectl get nodes` (kubelet versions) during the upgrade.

## Pitfalls
- In the exam, the apt repo is often already set for the target version. Check `apt-cache madison kubeadm` before changing the repo.
- Running `kubeadm upgrade apply` on a worker. Workers use `kubeadm upgrade node`.
- Forgetting `systemctl daemon-reload && systemctl restart kubelet`: the node still reports the old version.
- Upgrading the worker's packages while you are on the control plane. Check `hostname` before you type.
