# Troubleshoot applications and Pods

## Status → cause cheat sheet

| What you see | Usual causes | Where to look |
|---|---|---|
| `Pending` | insufficient CPU/memory; taints without tolerations; nodeSelector/affinity matches nothing; unbound PVC; quota | `describe pod` Events ("0/3 nodes are available: …") |
| `ContainerCreating` (stuck) | volume mount failing (missing ConfigMap/Secret/PVC); CNI not ready; image still pulling | `describe pod` Events |
| `ImagePullBackOff` / `ErrImagePull` | typo in image or tag; private registry without `imagePullSecrets`; no network | Events: "not found", "unauthorized" |
| `CreateContainerConfigError` | missing ConfigMap/Secret key referenced in env | Events |
| `CrashLoopBackOff` | app exits: bad command/args, missing config, failing liveness probe, OOMKilled | `logs -p`, `describe` (Last State, Exit Code, Reason) |
| `Running` but `0/1 READY` | readiness probe failing | `describe` (Readiness probe failed) |
| `OOMKilled` (exit 137) | memory limit too low | `describe` Last State |
| `Completed` repeatedly in a Deployment | the command finishes; Deployments need long-running processes | container command |
| `Error` (exit 1/2/126/127) | 126 = not executable, 127 = command not found | `logs`, command |
| `Terminating` (stuck) | finalizers; node gone | `k get pod -o yaml` finalizers; last resort `--force --grace-period=0` |

The status tells you how far the Pod got:

{{visualization: pod-failure-stages}}

## Tools

```bash
k describe pod web
k get pod web -o yaml | less                        # compare spec vs status
k get pod web -o jsonpath='{.status.containerStatuses[0].lastState}'
k exec -it web -- sh                                # if the image has a shell
k debug -it web --image=busybox:1.36 --target=web   # ephemeral debug container sharing the target's process namespace
k debug web -it --copy-to=web-dbg --container=web -- sh   # debug a copy with a changed command
k debug node/w1 -it --image=busybox:1.36            # shell on a node (host fs at /host)
k port-forward pod/web 8080:80                      # test the app directly
k get pod web -o yaml > fix.yaml && vi fix.yaml && k replace --force -f fix.yaml
```

## Lab: break-and-fix drill (do each, then describe the cause in one sentence)

```bash
k create deploy b1 --image=nginx:1.277                          # ImagePullBackOff → fix the tag
k run b2 --image=busybox -- sh -c 'exit 3'                       # CrashLoopBackOff → logs -p, exit code
k run b3 --image=nginx $do > b3.yaml   # add resources.requests.cpu: "100" → Pending (Insufficient cpu)
k create deploy b4 --image=nginx $do > b4.yaml   # add nodeSelector disk=nvme → Pending (no matching node)
k run b5 --image=nginx $do > b5.yaml   # add env from configMapKeyRef name=nope → CreateContainerConfigError
k run b6 --image=nginx $do > b6.yaml   # add a livenessProbe httpGet port 8080 → restarts every ~30 s
k run b7 --image=nginx $do > b7.yaml   # add a PVC volume claimName=missing → Pending
k run b8 --image=polinux/stress -- stress --vm 1 --vm-bytes 300M   # with limits.memory 100Mi → OOMKilled
```

Then ask a friend (or write a script) to break things without telling you what they changed, and fix each within 5 minutes.
