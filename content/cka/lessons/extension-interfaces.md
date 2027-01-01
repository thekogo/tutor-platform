# Extension interfaces: CRI, CNI, CSI

## Key ideas
Kubernetes defines interfaces and lets plugins implement them:

| Interface | Who calls it | Implementations | Where to look on a node |
|---|---|---|---|
| **CRI** (Container Runtime Interface, gRPC) | kubelet | containerd, CRI-O | socket `unix:///run/containerd/containerd.sock`; kubelet flag/config `containerRuntimeEndpoint`; `systemctl status containerd`; `crictl` |
| **CNI** (Container Network Interface) | the runtime, when a Pod sandbox is created | Calico, Cilium, Flannel, Weave… | config in `/etc/cni/net.d/`, binaries in `/opt/cni/bin/`, plus the plugin's DaemonSet in kube-system or its own namespace |
| **CSI** (Container Storage Interface, gRPC) | kubelet + external sidecars (provisioner, attacher, resizer) | cloud disks, Ceph, NFS, local-path… | `k get csidrivers`, `k get csinodes`, the driver's controller Deployment + node DaemonSet |

Break one interface at a time and compare the symptoms:

{{visualization: node-interfaces}}

Other extension points to recognise: **CRDs** and the **aggregation layer** (APIService), **admission webhooks**, **device plugins** (GPUs), **scheduler plugins**.

## crictl: kubectl for the container runtime (on the node)

```bash
sudo crictl ps                 # running containers  (-a includes exited)
sudo crictl pods               # Pod sandboxes
sudo crictl logs <container-id>
sudo crictl inspect <container-id> | less
sudo crictl images ; sudo crictl pull nginx:alpine ; sudo crictl rmi <img>
sudo crictl info               # runtime config, including the CNI status
```

## Commands

```bash
ls /etc/cni/net.d/ ; cat /etc/cni/net.d/*.conflist      # which CNI is configured?
ls /opt/cni/bin/
k get pods -A -o wide | grep -Ei 'calico|cilium|flannel|weave'
k get csidrivers ; k get csinodes
sudo cat /var/lib/kubelet/config.yaml | grep -i containerRuntimeEndpoint
```

## Lab
1. On a node, use `crictl ps` to find the kube-proxy container and read its logs with `crictl logs`.
2. Identify the CNI on your kind and kubeadm clusters from `/etc/cni/net.d`.
3. On lab B, temporarily move the `/etc/cni/net.d/*` files away on a worker and restart kubelet. Create a Pod on that node and read the event (`network plugin not ready` / `NetworkPluginNotReady`). Restore.
4. On a node, `sudo systemctl stop containerd`. Watch the node turn `NotReady` (after ~40 s) and read `journalctl -u kubelet`. Start it again.
5. Run `k get csidrivers` on kind (none) and read the local-path provisioner Deployment in `local-path-storage` to see how dynamic provisioning works without CSI.
