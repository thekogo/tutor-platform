# Pod connectivity (the Kubernetes network model)

## Key ideas
The model has three rules:
1. Every Pod gets its own IP address (from the Pod CIDR; each node usually owns a slice, `node.spec.podCIDR`).
2. Pods can reach all other Pods on any node **without NAT**.
3. Agents on a node (kubelet) can reach all Pods on that node.

Containers in a Pod share the IP and talk over `localhost`. The **CNI plugin** implements the model (veth pairs, bridges or routing, overlays such as VXLAN, or eBPF). Pod IPs are ephemeral, which is why Services exist.

Block the network between the nodes and see what still works:

{{visualization: pod-network-path}}

```bash
k get pods -o wide                                     # Pod IPs and nodes
k get nodes -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.podCIDR}{"\n"}{end}'
k get pod web -o jsonpath='{.status.podIP}'
k exec tmp -- wget -qO- -T2 <pod-ip>:80
sudo grep cluster-cidr /etc/kubernetes/manifests/kube-controller-manager.yaml   # Pod CIDR
sudo grep service-cluster-ip-range /etc/kubernetes/manifests/kube-apiserver.yaml # Service CIDR
```

## Lab
1. Run two nginx Pods pinned to different nodes (use `nodeName`). From a busybox Pod, reach both by Pod IP.
2. Find the Pod CIDR and Service CIDR from the control-plane manifests.
3. Delete a Pod managed by a Deployment and observe that the replacement gets a different IP.
