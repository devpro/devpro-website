---
title: "Thousands of pod restarts and no error: MicroK8s and Docker on the same machine"
tags: [kubernetes, container, troubleshooting]
image: ../images/microk8s-docker-pod-restarts.png
imageAlt: The docker network create command adds an address to the machine, MicroK8s creates a new certificate, and all the pods restart.
---
On a machine that runs both MicroK8s and Docker, a new Docker network can restart every pod of the cluster, and nothing in the pods explains it.

<!-- more -->

## The symptom

A local MicroK8s cluster works, but the restart counters grow every day.
After some weeks, some pods show thousands of restarts.

The usual checks give no answer:

- `kubectl describe pod` shows no useful `Last State`.
- `kubectl logs --previous` finds no previous container.
- The memory and the CPU of the machine are fine.
- The restarts hit all the pods, in all the namespaces, at the same time.

The last point is the important one.
When all the pods restart together, the workload is not the cause.
The cluster itself restarts.

## The cause

MicroK8s runs a small service named `apiserver-kicker`.
Every 5 seconds, it compares the addresses of the machine with the addresses in the certificate of the API server.
When the two lists are different, it creates a new certificate.
Then it stops the Kubernetes services and all the containers, and starts them again.

This is a good idea for a laptop that moves from one network to another.
The API server stays reachable on its new address, with a valid certificate.

The gotcha is in the list of addresses.
The service reads it from `hostname -I`, and removes only the interfaces of the cluster network, such as `vxlan.calico` or `cni0`.
The bridges of Docker stay in the list.

```bash
hostname -I
```

```text
192.0.2.10 172.17.0.1 172.18.0.1 10.1.77.0
```

Here, `172.17.0.1` is the default bridge of Docker, and `172.18.0.1` is the bridge of a Docker network.

Each new Docker network has a bridge, and each bridge has an address.
These common commands therefore change the list:

- `docker network create` and `docker network rm`
- `docker compose up` and `docker compose down`
- a test suite that creates a network for each run
- a tool that runs a cluster in Docker, such as k3d or kind

One `docker compose up` followed by one `docker compose down` can restart the full cluster two times.

## The proof

The service writes a line in its journal each time:

```bash
journalctl -u snap.microk8s.daemon-apiserver-kicker --since '-1 day' \
  | grep 'cert change detected'
```

```text
cert change detected. Restarting the cluster-agent
cert change detected. Reconfiguring the kube-apiserver
```

If the times of these lines match the restarts of the pods, the cause is confirmed.

A second test takes one minute.
Create an empty network, and watch the pods:

```bash
docker network create kicker-test
microk8s kubectl get pods -A --watch
docker network rm kicker-test
```

This test restarts all the pods, so it is only for a development machine.

## The fix

The service looks for a lock file before it compares the addresses.
When the file exists, it does not create a new certificate for a change of address:

```bash
sudo touch /var/snap/microk8s/current/var/lock/no-cert-reissue
```

No restart is necessary, because the service reads the file at each check.

## The cost of the fix

With the lock, the certificate keeps the addresses that it has.
It no longer follows a real change of address, for example after a change of Wi-Fi network.

This has no effect on local use.
`microk8s kubectl` connects to `127.0.0.1`, and the pods connect to the service address of the API server.
The certificate always contains these two addresses.

It has an effect on a client that connects from another machine, with the address of the host.
After a real change of address, create the certificate by hand:

```bash
sudo microk8s refresh-certs --cert server.crt
```

To go back to the default behavior, remove the lock file.
MicroK8s then compares the addresses again, and can restart the cluster one more time.

## Key points

- Pods that all restart at the same time show a problem of the node, not of the application.
- Two tools on one machine share more than the CPU and the memory.
  They also share the network interfaces.
- On a development machine with MicroK8s and Docker, the `no-cert-reissue` lock is a good default.

This behavior was checked in the scripts of MicroK8s 1.34.
