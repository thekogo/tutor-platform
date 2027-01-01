# Troubleshoot control-plane components

## Key ideas
- On kubeadm, the apiserver, etcd, scheduler and controller-manager are **static Pods**. When one is broken, the manifest in `/etc/kubernetes/manifests/` is almost always the cause: a typo in a flag, a wrong file path or port, a bad cert path, a YAML error, or a wrong image tag.
- Symptoms by component:

| Broken | Symptom |
|---|---|
| kube-apiserver | `kubectl`: "connection refused :6443" / timeouts. Nothing works. |
| etcd | apiserver crash-loops (cannot reach etcd) → same as above |
| kube-scheduler | new Pods stay `Pending` with **no events** from the scheduler |
| kube-controller-manager | Deployments do not create ReplicaSets/Pods; scaling does nothing; Service endpoints are not updated; nodes never marked NotReady |
| kubelet (on cp) | static Pods not (re)started; node NotReady |

Before you read on, pick a component and guess what `kubectl` will show:

{{visualization: control-plane-chain}}

## Procedure when kubectl works

```bash
k get pods -n kube-system
k describe pod kube-scheduler-cp1 -n kube-system
k logs kube-controller-manager-cp1 -n kube-system
```

## Procedure when the apiserver is down

```bash
ssh cp1 ; sudo -i
crictl ps -a | grep -E 'apiserver|etcd'           # Exited? restarting?
crictl logs <container-id> 2>&1 | tail -20        # the actual error
ls /var/log/pods/ | grep apiserver                # if no container exists at all (YAML error)
journalctl -u kubelet -e | grep -i apiserver      # kubelet reports manifest parse errors here
vi /etc/kubernetes/manifests/kube-apiserver.yaml  # fix it
watch crictl ps                                    # wait for it to come back (30–90 s)
```

Common planted errors:
- `--etcd-servers=https://127.0.0.1:2380` (peer port) instead of `2379`
- wrong `--client-ca-file` / `--tls-cert-file` path
- misspelled flag name (`--authorization-modes`)
- wrong `image:` tag
- YAML indentation broken → **no container at all**; the kubelet logs say "could not process manifest"
- scheduler/controller-manager `--kubeconfig=/etc/kubernetes/scheduler.conf` path typo
- a probe port or `command` changed

## Lab (lab B, or `docker exec` into the kind control plane)
Do each break, observe the symptom from kubectl's point of view, then fix it from the node:
1. In `kube-apiserver.yaml`, change `--etcd-servers` to port 2380.
2. In `kube-scheduler.yaml`, change `--kubeconfig` to `/etc/kubernetes/scheduler.conff`.
3. In `kube-controller-manager.yaml`, change the command to `kube-controller-manegar`. Then try scaling a Deployment.
4. Break the YAML indentation in `etcd.yaml`.
5. Move `kube-apiserver.yaml` to `/root/` and back.
