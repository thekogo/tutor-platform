# Kubernetes architecture

## Key ideas

| Component | Runs where | How it runs on a kubeadm cluster | Job |
|---|---|---|---|
| **kube-apiserver** | control plane | static Pod | The only component that talks to etcd. Every client (kubectl, kubelet, controllers) goes through it. Handles authentication → authorization (RBAC) → admission → persistence. |
| **etcd** | control plane (or external) | static Pod | Key-value store holding all cluster state. Lose it without a backup = lose the cluster. |
| **kube-scheduler** | control plane | static Pod | Watches for Pods with no `nodeName` and picks a node (filter → score). |
| **kube-controller-manager** | control plane | static Pod | Runs the control loops: Deployment, ReplicaSet, Node, Job, EndpointSlice, ServiceAccount… Each loop moves *actual* state toward *desired* state. |
| **cloud-controller-manager** | control plane | optional | Cloud integrations (LoadBalancer Services, node lifecycle). Not present on bare kubeadm. |
| **kubelet** | every node | **systemd service** | Registers the node, watches the API for Pods bound to it, runs them through the CRI, reports status, runs probes. Also starts static Pods from `/etc/kubernetes/manifests`. |
| **container runtime** (containerd) | every node | systemd service | Pulls images, runs containers. kubelet talks to it over the **CRI** socket. |
| **kube-proxy** | every node | DaemonSet | Programs iptables/IPVS/nftables rules so Service IPs reach Pod IPs. (Some CNIs like Cilium can replace it.) |
| **CoreDNS** | cluster | Deployment in kube-system | DNS for Services and Pods. |
| **CNI plugin** (Calico, Cilium, Flannel…) | every node | DaemonSet + binaries | Gives each Pod an IP and connects Pods across nodes. |

**What happens on `kubectl create deployment web --image=nginx`:**
1. kubectl sends the Deployment to the apiserver; it is authenticated, authorized, admitted and stored in etcd.
2. The Deployment controller creates a ReplicaSet; the ReplicaSet controller creates Pods (no node yet).
3. The scheduler assigns each Pod a node (writes `spec.nodeName`).
4. The kubelet on that node sees the Pod, asks containerd (via CRI) to pull and run it, asks the CNI for an IP.
5. kubelet reports status back; the Pod becomes `Running` / `Ready`.

Stop one component at a time and see how far the same command gets:

{{visualization: control-plane-chain}}

**Static Pods** are defined by files on a node, not by the API. kubelet watches `staticPodPath` (default `/etc/kubernetes/manifests`) and runs whatever YAML is there. The apiserver shows a read-only "mirror Pod" named `<name>-<nodename>`. To change one, **edit the file**; deleting the mirror Pod with kubectl does nothing permanent.

## Commands

```bash
k get nodes -o wide
k get pods -n kube-system -o wide              # see static Pods: etcd-cp1, kube-apiserver-cp1, ...
k cluster-info
k api-resources                                 # every resource type, short name, namespaced or not, API group
k get --raw='/readyz?verbose'                   # apiserver health checks
# on a node:
sudo systemctl status kubelet
sudo cat /var/lib/kubelet/config.yaml | grep staticPodPath
sudo ls /etc/kubernetes/manifests
```

## Lab

1. On your kind cluster, run `k get pods -n kube-system -o wide`. Identify which Pods are static (name ends with the node name) and which are from a Deployment/DaemonSet (random suffix).
2. `docker exec -it cka-control-plane bash`, then `ls /etc/kubernetes/manifests`. Open `kube-scheduler.yaml` and find the `--kubeconfig` flag.
3. Move the scheduler manifest away: `mv /etc/kubernetes/manifests/kube-scheduler.yaml /tmp/`. Exit, create a Deployment, and observe that Pods stay `Pending`. Move the file back and watch them get scheduled.
4. Run `k api-resources --namespaced=false` and list five cluster-scoped resources.

## Pitfalls
- kubelet is **not** a Pod. If kubelet is down, nothing on that node is managed, including static Pods.
- Deleting a static mirror Pod with kubectl: it comes right back. Fix static Pods by editing the manifest.
