# Highly available control plane

## Key ideas
- **Stacked etcd** (default): each control-plane node runs its own etcd member. Simpler, fewer machines; losing a node loses an apiserver *and* an etcd member.
- **External etcd**: etcd on separate hosts. More machines, better isolation.
- etcd uses Raft, so a majority (**quorum = ⌊n/2⌋ + 1**) must be up. 3 members tolerate 1 failure, 5 tolerate 2. Even numbers add no tolerance (4 still tolerates 1).

Compare 3 members with 4:

{{visualization: etcd-quorum}}

- All clients (kubelets, kubectl, controllers) must reach the apiservers through a **stable endpoint**: a load balancer or VIP (HAProxy + keepalived, kube-vip, or a cloud LB) passed as `--control-plane-endpoint`.
- The scheduler and controller-manager run on every control-plane node but use **leader election** (only one is active; see the Leases in kube-system).

## Commands

```bash
# first control plane
sudo kubeadm init --control-plane-endpoint "k8s-api.lab:6443" --upload-certs --pod-network-cidr=192.168.0.0/16
# output contains two join commands; the control-plane one includes:
sudo kubeadm join k8s-api.lab:6443 --token <t> --discovery-token-ca-cert-hash sha256:<h> \
  --control-plane --certificate-key <key>
# the uploaded certs (and the key) expire after 2 hours; to regenerate:
sudo kubeadm init phase upload-certs --upload-certs
kubeadm token create --print-join-command        # then add --control-plane --certificate-key <new key>

kubectl get leases -n kube-system                 # kube-scheduler, kube-controller-manager holders
kubectl -n kube-system exec etcd-cp1 -- etcdctl --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt \
  --key=/etc/kubernetes/pki/etcd/server.key member list -w table
```

## Lab (optional, needs 3 control-plane VMs + 1 LB VM or kube-vip)
1. Put HAProxy on an extra VM forwarding TCP 6443 to cp1–cp3 (or follow the kube-vip static Pod guide).
2. Init cp1 with `--control-plane-endpoint` and `--upload-certs`; join cp2 and cp3 as control planes.
3. Run `etcdctl member list`: 3 members. Shut down cp1 and confirm `kubectl get nodes` still works through the LB.
4. Shut down a second control plane and see the API fail (no quorum).

If you cannot build it, make sure you can at least explain stacked vs external etcd, quorum math, and the `--control-plane` / `--certificate-key` join flags. Exam tasks here are usually about knowing the procedure.
