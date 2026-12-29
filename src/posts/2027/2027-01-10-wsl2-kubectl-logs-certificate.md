---
title: "kubectl logs fails on WSL2 after a network change"
tags: [kubernetes, windows, troubleshooting]
image: ../images/wsl2-kubectl-logs-certificate.png
imageAlt: The kubectl get command needs only the API server. The kubectl logs command also needs the kubelet, whose certificate has the old address.
---
On WSL2, `kubectl get` can work when `kubectl logs` and `kubectl exec` fail with a certificate error: the machine has a new address, and the certificate of the kubelet does not know it.

<!-- more -->

## The symptom

A MicroK8s cluster runs on a Windows laptop, in WSL2.
It worked yesterday.
Today, one command fails:

```bash
kubectl logs my-pod
```

```text
tls: failed to verify certificate: x509: cannot validate certificate
for 192.0.2.10 because it doesn't contain any IP SANs
```

`kubectl exec`, `kubectl attach` and `kubectl port-forward` fail too.
But `kubectl get`, `kubectl apply` and the applications work.

## The cause

Most commands talk only to the API server.
The four commands above need one more connection, from the API server to the kubelet of the node:

```txt
kubectl get   ->  API server
kubectl logs  ->  API server  ->  kubelet (port 10250)
```

The kubelet shows its own certificate for this second connection.
The certificate contains a list of names and addresses, the SANs (Subject Alternative Names).
If the address of the node is not in the list, the API server refuses the connection.

MicroK8s creates this certificate during its installation, with the addresses of that day.
A restart does not create it again.
On a server, this is not a problem, because the address does not change.
On WSL2 with the `mirrored` network mode, the address follows the network of Windows.
It can change with a new Wi-Fi network, a VPN, a docking station, or after sleep.

One command shows the content of the certificate:

```bash
sudo openssl x509 -noout -ext subjectAltName \
  -in /var/snap/microk8s/current/certs/kubelet.crt
```

If the current address is not in the result, the cause is confirmed.

## The fix

It is possible to disable the verification of the certificate, but this only hides the problem.
Kubernetes has a real solution: the kubelet can ask the cluster for a new certificate.

Add this line to `/var/snap/microk8s/current/args/kubelet`:

```ini
--rotate-server-certificates=true
```

Then restart MicroK8s, which also restarts the pods:

```bash
sudo microk8s stop
sudo microk8s start
```

The kubelet now creates a certificate signing request (CSR).
Kubernetes does not approve this type of request by itself, so one more step is necessary:

```bash
kubectl get csr
kubectl certificate approve <csr-name>
```

`kubectl logs` works again.

After the next change of address, the kubelet creates a new request, and it needs a new approval.
This command approves all the requests of this type that wait:

```bash
kubectl get csr -o json \
  | jq -r '.items[]
      | select(.spec.signerName == "kubernetes.io/kubelet-serving")
      | select(.status.conditions == null)
      | .metadata.name' \
  | xargs -r kubectl certificate approve
```

A timer can run it on a personal machine.
On a shared cluster, an automatic approval with no verification is a security risk, because any node could ask for the address of another one.

## A different error, the same origin

The message can also be this one:

```text
error dialing backend: dial tcp 192.0.2.10:10250: connect: no route to host
```

Here, the API server uses the old address of the node.
When the arguments of the kubelet contain a `--node-ip` value, it must be updated too.

## How a repair can make things worse

A tempting solution is to call the internal scripts of MicroK8s, to create the certificates again.
This can break the cluster more, because of a detail of the shell:

```bash
create_certificate > client.crt
```

The shell empties `client.crt` **before** it starts the command.
If the command fails, the old certificate is gone, and an empty file takes its place.
The next error is then very different:

```text
tls: failed to find any PEM data in certificate input
```

This new message hides the state of the first problem.
The first fix can be correct, and still look like a failure.

Two habits prevent this.
The first one is a copy of the folder before any change:

```bash
sudo cp -a /var/snap/microk8s/current/certs ~/microk8s-certs-backup
```

The second one is to write to a temporary file, and to replace the real file only after a success:

```bash
create_certificate > client.crt.new && mv client.crt.new client.crt
```

A quick search finds the files that are already empty:

```bash
sudo find /var/snap/microk8s/current/certs -size 0
```

## Key points

- If `get` works and `logs` fails, look at the connection between the API server and the kubelet.
- A certificate with a fixed address does not fit a machine with a variable address.
- `command > file` destroys the file even when the command fails.
