---
title: "A vulnerability scanner can miss malicious npm packages"
tags: [security, open-source, how-to]
image: ../images/malicious-npm-packages-scanner.png
imageAlt: Of four malicious npm releases, Trivy finds only debug 4.4.2, and the OSV database finds all four.
---
A clean vulnerability report does not mean that no package is malicious.
A small test with four known malicious releases shows the gap, and a free database fills it.

<!-- more -->

## Two different problems

A **vulnerable** package has a defect that an attacker can use.
The fix is an update, and there is often some time to plan it.

A **malicious** package is the attack.
Its code can run during `npm install`, on the machine of the developer, before any scan of the final image.

Many teams use the same tool for both, and expect it to find both.

## The test

A scanner reads the lock file, so nothing has to be installed.
This `package-lock.json`, written by hand, names four releases known as malicious:

```json
{
  "name": "scanner-test",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "packages": {
    "": { "name": "scanner-test", "version": "1.0.0" },
    "node_modules/chalk": { "version": "5.6.1" },
    "node_modules/debug": { "version": "4.4.2" },
    "node_modules/@ctrl/tinycolor": { "version": "4.1.1" },
    "node_modules/plain-crypto-js": { "version": "4.2.1" }
  }
}
```

> **Warning:** `npm install` must never run in this folder.

Trivy reads it in a second:

```bash
trivy fs --scanners vuln .
```

The result, in December 2026 with Trivy 0.77.0:

Package                 | Trivy          | OSV
------------------------|----------------|---------------
`debug` 4.4.2           | CVE-2025-59144 | MAL-2025-46974
`chalk` 5.6.1           | Nothing        | MAL-2025-46969
`@ctrl/tinycolor` 4.1.1 | Nothing        | MAL-2025-47141
`plain-crypto-js` 4.2.1 | Nothing        | MAL-2026-2306

Trivy is a good tool for vulnerabilities.
But three of these four releases are not in the data it uses, and the one it finds has the severity "high", as many ordinary vulnerabilities do.

## The OSV database

[OSV](https://osv.dev) is an open database of vulnerabilities.
It also contains the reports of malicious packages, with identifiers that start with `MAL-`.

Its API answers for one package and one version:

```bash
curl -s https://api.osv.dev/v1/query \
  -d '{"version": "5.6.1", "package": {"name": "chalk", "ecosystem": "npm"}}' \
  | jq -r '.vulns[]? | "\(.id) \(.summary)"'
```

```text
MAL-2025-46969 Malicious code in chalk (npm)
```

The next version, 5.6.2, gives no result: it is clean.

## The older incidents

The `MAL-` prefix is not enough.
Some older incidents, such as `coa` 2.0.3, have only a GitHub advisory:

```text
GHSA-73qr-pfmq-6rp8 Embedded malware in coa
```

These advisories often have the weakness type CWE-506, "Embedded Malicious Code".
A filter needs both conditions:

```bash
jq -r '.vulns[]?
  | select((.id | startswith("MAL-")) or ((.database_specific.cwe_ids // []) | index("CWE-506")))
  | .id'
```

## Keep the list of packages private

A call to the API for each package sends the list of dependencies to an external service.
For a private project, the full export is a better choice, because the comparison is then done on the machine:

```bash
curl -O https://osv-vulnerabilities.storage.googleapis.com/npm/all.zip
```

The npm export is about 220 MB, and there is one for each ecosystem, such as PyPI, Go and NuGet.

## Two more blind spots

**Development dependencies.**
By default, Trivy leaves them out.
They are not in production, but they are installed on the machine of the developer, where a malicious package is just as dangerous:

```bash
trivy fs --include-dev-deps .
```

**.NET projects without a lock file.**
Trivy reads `packages.lock.json`, which many projects do not have.
The report is then empty, and it looks the same as a clean report.
The file is created with this property in the project:

```xml
<RestorePackagesWithLockFile>true</RestorePackagesWithLockFile>
```

## The check must come early

A check in the CI comes after the first `npm install` on a developer machine.
Two settings reduce the risk before that:

- `npm ci` installs exactly the versions of the lock file, so a new release does not enter by surprise.
- `npm ci --ignore-scripts` does not run the install scripts, which are a common way in.
  Some packages need these scripts to work, so this needs a test in each project.

## What to remember

- Vulnerable and malicious packages are two problems, with two checks.
- A scanner must be tested with a known bad case, because an empty report proves nothing.
- OSV has the data, and its exports work without sending anything out.
