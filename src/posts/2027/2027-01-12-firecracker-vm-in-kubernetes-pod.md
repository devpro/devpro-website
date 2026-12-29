---
title: "Run a Firecracker virtual machine inside a Kubernetes pod"
tags: [kubernetes, virtualization, network]
image: ../images/firecracker-vm-in-kubernetes-pod.png
imageAlt: In a pod, eth0, a bridge and tap0 connect the cluster network to a Firecracker virtual machine that has the IP address of the pod.
---
A Firecracker virtual machine can run in an ordinary pod and use the address of this pod, so that Services and network policies work with no change.

<!-- more -->

## Why a virtual machine in a pod

Containers share the kernel of their node.
Some workloads need a kernel of their own: untrusted code, a Docker daemon, a test of kernel features, or a Kubernetes node for training.

[KubeVirt](https://kubevirt.io/) is the complete answer for virtual machines on Kubernetes.
For a small machine that lives for one hour, a simpler design is possible: one pod that runs one `firecracker` process.

## Step 1: access to KVM

Firecracker needs two devices of the node: `/dev/kvm` and `/dev/net/tun`.
A privileged pod can use them, but it can also use everything else.

A device plugin is a better solution.
It offers the devices as resources, and the pod asks for them as it asks for memory:

```yaml
resources:
  limits:
    devic.es/kvm: "1"
    devic.es/tun: "1"
```

The names depend on the plugin.
These ones come from [generic-device-plugin](https://github.com/squat/generic-device-plugin).
The scheduler then selects only a node that has the devices.
The plugin itself is privileged, but the pods of the virtual machines are not.

The node must offer KVM.
This means a physical server, or a cloud instance with nested virtualization.

## Step 2: the network, and the gotcha

On a normal host, the solution is well known: a private address for the guest, and NAT to the outside.
In a pod, this fails:

```bash
cat /proc/sys/net/ipv4/ip_forward
echo 1 > /proc/sys/net/ipv4/ip_forward
```

```text
0
can't create /proc/sys/net/ipv4/ip_forward: Read-only file system
```

NAT needs IP forwarding.
In a pod, it is off by default, and `/proc/sys` is read-only.
Kubernetes sees this setting as an unsafe `sysctl`, which an administrator must allow on each node.

NAT has a second problem.
The cluster knows the address of the pod, not the address of the guest.
An incoming connection then needs one more rule for each port.

## Step 3: give the address of the pod to the guest

The solution is to remove the pod from the path.
The guest takes the IP address and the MAC address of the pod.
A bridge connects the two sides:

```txt
cluster network <-> eth0 <-> br0 <-> tap0 <-> guest
                   (no IP)                   (IP and MAC of the pod)
```

An init container builds the bridge:

```bash
mac=$(cat /sys/class/net/eth0/address)
mtu=$(cat /sys/class/net/eth0/mtu)
# save the address and the routes for the guest before this point

ip tuntap add dev tap0 mode tap user 0
ip link add br0 type bridge

ip addr flush dev eth0
ip link set eth0 down
ip link set eth0 address "$new_mac"
ip link set eth0 master br0
ip link set tap0 master br0
ip link set tap0 mtu "$mtu"

for dev in eth0 tap0 br0; do ip link set "$dev" up; done
```

`eth0` gets a new random MAC address, because the guest now uses the original one.
Firecracker receives this original address in its configuration.

For the cluster, nothing changed.
The Services, the DNS names and the network policies see the address of the pod, and the guest answers.

## Three details that take time

**The routes.**
Some network plugins give the pod an address with a `/32` mask, and a gateway outside this network.
Calico does this, with the gateway `169.254.1.1`.
The `ip=` option of the Linux boot line cannot express it.
The init script of the guest must run the same `ip addr` and `ip route` commands as the pod had.

**The MTU.**
Cluster networks often use packets smaller than 1500 bytes.
A guest that keeps 1500 can open a connection, and then lose the large packets with no error.

**The DNS.**
A copy of `/etc/resolv.conf` from the pod lets the guest resolve the names of the cluster.

## Step 4: keep the permissions small

The construction of the bridge needs the `NET_ADMIN` capability.
The virtual machine does not.
The bridge and the `tap0` interface belong to the pod, and stay after the end of the init container.
The two steps can therefore have different permissions:

```yaml
spec:
  automountServiceAccountToken: false
  initContainers:
    - name: prepare
      securityContext:
        capabilities:
          add: [NET_ADMIN]
  containers:
    - name: vm
      command: [firecracker, --no-api, --config-file, /work/vm.json]
      securityContext:
        allowPrivilegeEscalation: false
        capabilities:
          drop: [ALL]
```

The process that runs for the full life of the pod has no capability.

The `baseline` level of Pod Security refuses `NET_ADMIN`, also in an init container.
A cluster that enforces this level needs an exemption.
It is better to exempt only these pods, with a dedicated `RuntimeClass`, than to open the full namespace.

## Limits

- This design was tested with Calico only.
  Another network plugin can refuse the change of MAC address on `eth0`.
- It was tested with IPv4 only.
- The memory limit of the pod must be higher than the memory of the guest, because Firecracker needs some memory too.
- There is no live migration.
  If the node stops, the machine is lost.

For long-lived machines, KubeVirt stays the better choice.

## Key points

- A pod can run a virtual machine without the `privileged` option.
- A guest with the address of the pod is simpler than NAT, and keeps the network policies active.
- An init container can hold the strong permission, so that the main process does not need it.
