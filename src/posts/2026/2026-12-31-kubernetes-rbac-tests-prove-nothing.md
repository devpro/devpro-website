---
title: "Kubernetes RBAC tests that prove nothing"
tags: [kubernetes, security, testing]
image: ../images/kubernetes-rbac-tests-prove-nothing.png
imageAlt: With AlwaysAllow, kubectl auth can-i answers yes to every question. With RBAC, it answers no to an unknown account.
---
A test of Kubernetes permissions can pass on every run and check nothing at all, because some local clusters allow everything by default.

<!-- more -->

## A test that looks correct

An application runs in a cluster with its own service account.
A `ClusterRole` gives this account the permissions that it needs, and no more.

`kubectl auth can-i` is the natural tool to test the role:

```bash
kubectl auth can-i list pods \
  --as=system:serviceaccount:demo:my-app -n demo
```

```text
yes
```

A script runs one check for each permission.
All the answers are `yes`, and the test is green.
The application then goes to a real cluster, and fails with `403 Forbidden`.

## The cause

Kubernetes can authorize requests in several modes.
RBAC is only one of them.
Another one is `AlwaysAllow`, which accepts every request.

MicroK8s uses `AlwaysAllow` until its `rbac` add-on is enabled.
The file with the default arguments of the API server shows it:

```bash
grep authorization-mode /snap/microk8s/current/default-args/kube-apiserver
```

```text
--authorization-mode=AlwaysAllow
```

On such a cluster, the `ClusterRole` objects exist and `kubectl get clusterrole` lists them.
But nothing reads them to make a decision.
`kubectl auth can-i` tells the truth: the action is allowed.
It does not say that everything else is allowed too.

The test asks "is this action allowed?", but the real question is "does this role allow the action?".

## Ask a question with a known answer

The solution is to start with a check that must fail.
A service account that does not exist has no permission, so the correct answer is `no`:

```bash
kubectl auth can-i get pods \
  --as=system:serviceaccount:demo:no-such-account -n demo
```

If the answer is `yes`, the cluster does not enforce RBAC.
All the other answers have no value.

This probe is better than reading the arguments of the API server, for two reasons:

- It works on any Kubernetes distribution, also when the control plane is not accessible.
- It tests the behavior, not the configuration.

## Three results, not two

The probe can also fail for another reason, such as a connection error.
A script must not read this error as a `no`:

```bash
answer=$(kubectl auth can-i get pods \
  --as=system:serviceaccount:demo:no-such-account -n demo 2>/dev/null || true)

case "$answer" in
  no*)
    echo "RBAC is enforced, the checks can start"
    ;;
  yes*)
    echo "SKIPPED: this cluster does not enforce RBAC"
    exit 0
    ;;
  *)
    echo "ERROR: the cluster gave no answer" >&2
    exit 1
    ;;
esac
```

`|| true` is there because `kubectl auth can-i` ends with an error code when the answer is `no`.

The word `SKIPPED` is important.
A test that cannot run must say so.
If it reports a success, the team trusts a result that does not exist.
In a pipeline, an error is an even better choice than a skip, because the cluster of a pipeline must be correct.

On MicroK8s, one command enables RBAC, and restarts the API server:

```bash
microk8s enable rbac
```

## Test what is refused

With RBAC active, a list of `yes` answers is still only half of the test.
A role that gives `cluster-admin` to the application passes all these checks.

A few negative checks complete the test:

```bash
sa=system:serviceaccount:demo:my-app

kubectl auth can-i list pods       --as=$sa -n demo         # yes
kubectl auth can-i delete nodes    --as=$sa                 # no
kubectl auth can-i get secrets     --as=$sa -n kube-system  # no
```

These lines protect against a role that becomes too wide with time.

## The same trap in other places

The rule applies to all tests of a security control: first, see the control refuse something.

- **Network policies.**
  Kubernetes accepts a `NetworkPolicy` even when the network plugin does not support it.
  A test must show that a forbidden connection fails, not only that a permitted connection works.
- **Authentication.**
  A test with a valid token must have a twin with no token, which expects a `401`.
- **Scanners.**
  A scanner that finds nothing can be a scanner that read nothing.
  A file with a known problem proves that it works.

## Key points

- A cluster can hold RBAC objects and ignore them.
- Before the real checks, ask a question that must get a `no`.
- A check that cannot fail is not a check.
