# Deployments, rolling updates and rollbacks

## Key ideas
- Deployment → manages **ReplicaSets** → manage **Pods**. Each change to the Pod **template** creates a new ReplicaSet (a new *revision*). Scaling does not create a revision.
- Strategies:
  - `RollingUpdate` (default): `maxSurge` (extra Pods above desired, default 25%) and `maxUnavailable` (Pods allowed down, default 25%). `maxSurge: 0, maxUnavailable: 1` = replace one at a time with no extra capacity. `maxSurge: 1, maxUnavailable: 0` = zero-downtime with one extra Pod.
  - `Recreate`: kill all old Pods, then start new ones (downtime).
- `minReadySeconds`: how long a new Pod must be Ready before it counts as available. `progressDeadlineSeconds` (default 600): after this the rollout is marked failed (`ProgressDeadlineExceeded`), but it is **not** rolled back automatically.
- `revisionHistoryLimit` (default 10) old ReplicaSets are kept for rollback.
- `--record` is deprecated. Set the `kubernetes.io/change-cause` annotation to fill the CHANGE-CAUSE column.

Go through the four strategies, then do it again with a broken image:

{{visualization: rolling-update}}

## Commands

```bash
k create deploy web --image=nginx:1.26 --replicas=4
k set image deploy/web nginx=nginx:1.27
k annotate deploy/web kubernetes.io/change-cause="nginx 1.27" --overwrite
k rollout status deploy/web
k rollout history deploy/web
k rollout history deploy/web --revision=2        # shows the template of revision 2
k rollout undo deploy/web                        # back to the previous revision
k rollout undo deploy/web --to-revision=1
k rollout pause deploy/web ; k rollout resume deploy/web   # batch several changes into one rollout
k rollout restart deploy/web                     # new Pods, same spec (adds a restartedAt annotation)
k get rs -l app=web
```

```yaml
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate: {maxSurge: 1, maxUnavailable: 0}
  minReadySeconds: 5
```

## Lab
1. Create `web` with `nginx:1.26`, 4 replicas, strategy `maxSurge: 1, maxUnavailable: 0`.
2. In a second terminal: `k get rs -w`. Update to `nginx:1.27` and watch the old RS scale down one by one.
3. Update to a broken image `nginx:doesnotexist`. Run `k rollout status` and see it hang. Check that the old Pods are still serving (thanks to `maxUnavailable: 0`).
4. `k rollout history`, then roll back to the 1.27 revision with `--to-revision`.
5. Switch the strategy to `Recreate`, update the image, and compare what `k get pods -w` shows.

## Pitfalls
- `rollout undo` creates a **new** revision number (the old one disappears from the list).
- Changing `replicas` or labels outside the template does not trigger a rollout.
- An exam task may say "record the change". Do it with the annotation, since `--record` may be removed.
