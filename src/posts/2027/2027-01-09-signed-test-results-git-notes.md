---
title: "Attach signed test results to a commit with Git notes"
tags: [git, security, how-to]
image: ../images/signed-test-results-git-notes.png
imageAlt: A Git note with a test result and its SSH signature points to a commit, and the SHA of this commit does not change.
---
Git can attach information to a commit without a change to its SHA.
With an SSH key, this information can also be signed, and no extra tool is necessary.

<!-- more -->

## The idea

The tests passed on a machine before the push.
How can the commit carry this information?

- The commit message is part of the commit, so a change after the tests gives a new SHA, which was never tested.
- A file in the repository has the same problem.
- A CI artifact is stored elsewhere, and it can expire.

**Git notes** solve this.
A note is linked to a commit, but it is stored beside it, in a reference of its own.

## Write a statement and sign it

The statement names the commit, so nobody can move it to another one:

```bash
sha=$(git rev-parse HEAD)
printf '{"commit":"%s","tests":"passed"}\n' "$sha" > statement.json
```

`ssh-keygen` does not only make keys: it also signs files.
A key for this use only is a good practice:

```bash
ssh-keygen -t ed25519 -C test-results -f ~/.ssh/test_results
ssh-keygen -Y sign -f ~/.ssh/test_results -n test-result statement.json
```

The signature is in `statement.json.sig`.
The `-n` option gives a namespace, which is a free text.
A signature made for `test-result` is not valid for another use, such as `git` or `file`.

## Attach both to the commit

```bash
git notes --ref=test-results add -F statement.json "$sha"
git notes --ref=test-results append -F statement.json.sig "$sha"
```

The note is now visible, and the SHA is the same as before:

```bash
git notes --ref=test-results show "$sha"
```

```text
{"commit":"999d0d4fd7f88c0bfd1df52f103eab4fb20c7720","tests":"passed"}

-----BEGIN SSH SIGNATURE-----
U1NIU0lHAAAAAQAAADMAAAALc3NoLWVkMjU1MTkAAAAg...
-----END SSH SIGNATURE-----
```

## Share the notes

This is the first gotcha: `git push` and `git clone` do not include the notes.
They need their own commands:

```bash
git push origin refs/notes/test-results
git fetch origin refs/notes/test-results:refs/notes/test-results
```

When two machines write notes, the second push is refused.
The notes are then fetched to another reference and merged, and a forced push is not necessary:

```bash
git fetch origin refs/notes/test-results:refs/notes/incoming
git notes --ref=test-results merge --strategy=cat_sort_uniq refs/notes/incoming
git push origin refs/notes/test-results
```

The `cat_sort_uniq` strategy sorts the lines when both sides have a note for the same commit.
It is safe only if each note is on one line, so a statement and its signature are better encoded in one line of JSON for this case.

## Verify the signature

The person who verifies needs a list of the accepted keys, with one name and one public key for each line:

```text
dev@example.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA...
```

This script takes the note apart and checks it:

```bash
note=$(git notes --ref=test-results show "$sha")
echo "$note" | sed '/^-----BEGIN/,$d' | sed '/^$/d' > payload.json
echo "$note" | sed -n '/^-----BEGIN/,$p' > payload.sig

ssh-keygen -Y verify -f allowed_signers -I dev@example.com \
  -n test-result -s payload.sig < payload.json
```

```text
Good "test-result" signature for dev@example.com with ED25519 key SHA256:y7DSoD7Z...
```

If one character of the statement changes, the command fails:

```text
Signature verification failed: incorrect signature
```

The script must also compare the commit in the statement with the commit that has the note.
Without this check, a valid note copied from another commit is accepted.

## Where to keep the accepted keys

The list can be a file in the repository, but it must be read from the default branch:

```bash
git show origin/main:.github/allowed_signers > allowed_signers
```

If it is read from the branch under review, a branch can add its own key and approve itself.

## The limits

- **The signature proves who says it, and not that it is true.**
  The owner of the key can sign a false result.
  The note gives traceability, but it does not replace the CI.
- **A new commit has no note.**
  An amend, a rebase or a squash changes the SHA, and the note stays on the old commit.
- **GitHub does not show the notes.**
  A CI job can read them and write the result in its summary.
- **Everyone who can read the repository can read the notes.**
  A statement must not contain a path, a machine name or a secret.

## What to remember

- Git notes add information to a commit without a new SHA.
- `ssh-keygen -Y sign` and `-Y verify` are enough to sign and verify.
- Notes must be pushed and fetched explicitly.
