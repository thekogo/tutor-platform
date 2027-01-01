# ConfigMaps and Secrets

## Key ideas
- **ConfigMap** = non-secret key/value or file data. **Secret** = the same, but values are base64-encoded in the API, can be encrypted at rest (if the apiserver is configured), and are stored in tmpfs on nodes. Base64 is **not** encryption.
- Secret types: `Opaque` (generic), `kubernetes.io/tls`, `kubernetes.io/dockerconfigjson` (image pull), `kubernetes.io/service-account-token`, `kubernetes.io/basic-auth`.
- Three ways to consume:
  1. Single env var: `env[].valueFrom.configMapKeyRef / secretKeyRef`
  2. All keys as env vars: `envFrom[].configMapRef / secretRef` (optional `prefix`)
  3. As files: a `configMap` / `secret` **volume** (each key becomes a file; `items` picks keys and paths; `defaultMode` sets permissions)
- Updates: **env vars never update** in a running container. **Mounted volumes do update** (after the kubelet sync, up to about a minute), **except when mounted with `subPath`**.
- `immutable: true` protects a ConfigMap/Secret from changes (delete and recreate to change it).

Change a value and see who notices:

{{visualization: config-update}}

```bash
k create cm app-cfg --from-literal=MODE=prod --from-literal=LOG=debug
k create cm nginx-conf --from-file=default.conf            # key = file name
k create cm env-cfg --from-env-file=app.env
k create secret generic db --from-literal=user=admin --from-literal=password='p@ss'
k create secret docker-registry regcred --docker-server=reg.example.com --docker-username=u --docker-password=p
k get secret db -o jsonpath='{.data.password}' | base64 -d
```

```yaml
spec:
  containers:
    - name: app
      image: busybox:1.36
      command: ['sh', '-c', 'env; cat /etc/cfg/MODE; sleep 3600']
      env:
        - name: DB_PASSWORD
          valueFrom: {secretKeyRef: {name: db, key: password}}
      envFrom:
        - configMapRef: {name: app-cfg}
          prefix: APP_
      volumeMounts:
        - {name: cfg, mountPath: /etc/cfg, readOnly: true}
        - {name: nginx, mountPath: /etc/nginx/conf.d/default.conf, subPath: default.conf}
  volumes:
    - name: cfg
      configMap: {name: app-cfg}
    - name: nginx
      configMap: {name: nginx-conf}
  imagePullSecrets: [{name: regcred}]
```

## Lab
1. Create `app-cfg` and `db` as above, and a Pod that uses all three consumption methods. Verify with `k exec -- env` and `k exec -- cat`.
2. Change `MODE` in the ConfigMap (`k edit cm app-cfg`). After about a minute, compare the file in `/etc/cfg/MODE` (updated) with the env var `APP_MODE` (not updated).
3. Reference a key that does not exist. Read the Pod status (`CreateContainerConfigError`) and the event message.
4. Decode a Secret value with jsonpath + `base64 -d`.

## Pitfalls
- `echo 'x' | base64` adds a newline. Use `echo -n` when you hand-write `data:`, or use `stringData:` (plain text, encoded by the API).
- A missing ConfigMap/Secret blocks the Pod from starting unless the reference is marked `optional: true`.
